const functions = require("firebase-functions");
const {getFirestore, Timestamp} = require("firebase-admin/firestore");
const admin = require("firebase-admin");
const bcrypt = require("bcryptjs");

// Initialize Firebase Admin SDK
admin.initializeApp();
const db = getFirestore();

/**
 * Recalculates and updates the waiting counters for all active customers
 * and the total waiting count for all barbers.
 */
async function updateWaitingCounts() {
  try {
    // 1. Fetch all active barbers who are not suspended or deleted
    const barbersSnap = await db.collection("users")
        .where("role", "==", "DEFAULT")
        .where("is_suspended", "==", false)
        .where("is_delete", "==", false)
        .get();

    // 2. Fetch all tickets that are still in 'PENDING' status
    const allActiveTicketsSnap = await db.collection("queue")
        .where("status", "==", "PENDING")
        .get();

    // Convert document snapshots into an array of data objects
    const allActiveTickets = allActiveTicketsSnap.docs.map((doc) => doc.data());

    const updatePromises = [];

    // 3. Iterate through each barber to calculate their specific queue count
    for (const barberDoc of barbersSnap.docs) {
      const barberId = barberDoc.id;
      const barberData = barberDoc.data();
      const barberServices = barberData.serviceIds || [];

      /**
       * Calculate the total count of tickets applicable to this barber.
       * A ticket is counted if:
       * - It is explicitly assigned to this barberId.
       * - OR it is unassigned and the barber offers the required serviceId.
       */
      const count = allActiveTickets.reduce((total, ticket) => {
        const isAssignedToMe = ticket.barberId === barberId;
        const isUnassigned = !ticket.barberId || ticket.barberId === "";
        const canProvideService = barberServices.includes(ticket.serviceId);

        if (isAssignedToMe || (isUnassigned && canProvideService)) {
          return total + 1;
        }
        return total;
      }, 0);

      // 4. Prepare the update operation for the barber's document
      updatePromises.push(
          barberDoc.ref.update({
            waitingCount: count, // Update only the barber side count
            updatedAt: new Date(),
          }),
      );
    }

    // 5. Execute all barber document updates in parallel for better performance
    if (updatePromises.length > 0) {
      await Promise.all(updatePromises);
    }

    console.log("All barbers' waitingCounts updated successfully.");
  } catch (error) {
    console.error("Error updating barber counts:", error);
  }
}

/**
 * Assigns the next available ticket number in the range 1-100 (prefix ORD-).
 * A number is considered "in use" when its ticket is not COMPLETED or CANCELLED.
 * Once a ticket is completed/cancelled its number is freed and can be reused.
 * Throws an error if all 100 slots are currently occupied.
 */
async function generateUniqueTicketId() {
  const MAX_TICKETS = 100;

  // Fetch all active (non-completed, non-cancelled) ticket numbers
  const activeSnapshot = await db.collection("queue")
      .where("status", "not-in", ["COMPLETED", "CANCELLED"])
      .select("ticketId")
      .get();

  const usedNumbers = new Set();
  activeSnapshot.forEach((doc) => {
    const id = doc.data().ticketId; // e.g. "ORD-7"
    if (id && id.startsWith("ORD-")) {
      const num = parseInt(id.replace("ORD-", ""), 10);
      if (!isNaN(num)) usedNumbers.add(num);
    }
  });

  // Find the lowest available number in [1, MAX_TICKETS]
  for (let n = 1; n <= MAX_TICKETS; n++) {
    if (!usedNumbers.has(n)) {
      return `ORD-${n}`;
    }
  }

  throw new Error(
      `Queue is at full capacity. All ${MAX_TICKETS} ticket slots are currently in use.`,
  );
}

/**
 * Cloud Function to add a service request to the queue.
 * Triggers: HTTP (allow unauthenticated access)
 *
 * Required body params:
 *   paymentId   (string)
 *   price       (number)
 *   serviceId   (string)
 *   serviceName (string)
 *   status      (string) - COMPLETED | CANCELLED | PENDING
 *
 * Optional body params:
 *   barberId    (string) - if a specific barber was selected by the user
 */
exports.addRequestToQueue = functions.https.onRequest(async (req, res) => {
  try {
    const data = req.body;

    // ── 1. Validation ──────────────────────────────────────────────────────────
    const requiredFields = [
      "paymentId", "price", "serviceId", "serviceName", "status",
    ];

    for (const field of requiredFields) {
      if (data[field] === undefined || data[field] === null || data[field] === "") {
        return res.status(400).json({error: `Missing required field: ${field}`});
      }
    }

    if (typeof data.price !== "number") {
      return res.status(400).json({error: "The 'price' field must be a number."});
    }

    const stringFields = ["paymentId", "serviceId", "serviceName", "status"];
    for (const field of stringFields) {
      if (typeof data[field] !== "string") {
        return res.status(400).json({error: `The '${field}' field must be a string.`});
      }
    }

    const validStatuses = ["COMPLETED", "CANCELLED", "PENDING"];
    if (!validStatuses.includes(data.status)) {
      return res.status(400).json({
        error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    // ── 2. Barber Assignment ────────────────────────────────────────────────────
    let selectedBarberId = data.barberId || null;

    if (selectedBarberId) {
      // Specific barber chosen — verify they exist and are not suspended
      const barberDoc = await db.collection("users").doc(selectedBarberId).get();
      if (!barberDoc.exists || barberDoc.data().is_suspended === true) {
        return res.status(400).json({
          error: `Barber with id '${selectedBarberId}' is not available.`,
        });
      }
      console.log(`Using provided barber: ${selectedBarberId}`);
    } else {
      // If the user does not provide a barber ID:
      // Leave the barber assignment blank and do not assign the queue automatically.
      console.log("No barberId provided. Queuing unassigned.");
      selectedBarberId = null;
    }

    // ── 3. Fetch service duration ───────────────────────────────────────────────
    let duration = 20; // default fallback in minutes

    const serviceDoc = await db.collection("services").doc(data.serviceId).get();
    if (serviceDoc.exists && typeof serviceDoc.data().duration === "number") {
      duration = serviceDoc.data().duration;
    }

    // ── 4. Compute time fields ─────────────────────────────────────────────────
    const now = new Date();
    const startTime = Timestamp.fromDate(now);
    const endTime = Timestamp.fromDate(new Date(now.getTime() + duration * 60 * 1000));

    // ── 5. Assign the next available ticket number (ORD-1 … ORD-100) ──────────
    const ticketId = await generateUniqueTicketId();
    console.log(`Assigned ticketId: ${ticketId}`);

    // ── 6. Build queue document ────────────────────────────────────────────────
    const queueData = {
      paymentId: data.paymentId, // string
      userId: data.userId || null, // string
      price: data.price, // number
      serviceId: data.serviceId, // string
      serviceName: data.serviceName, // string
      barberId: selectedBarberId, // string | null
      ticketId: ticketId, // string  e.g. "ORD-7A3K"
      status: data.status, // string
      duration: duration, // number  (minutes)
      startTime: startTime, // timestamp
      endTime: endTime, // timestamp
      createdAt: Timestamp.now(), // timestamp
      updatedAt: Timestamp.now(), // timestamp
    };

    // ── 7. Write to Firestore ──────────────────────────────────────────────────
    const queueRef = await db.collection("queue").add(queueData);
    const queueId = queueRef.id;

    console.log(`Queue entry created. ID: ${queueId}, Ticket: ${ticketId}`);

    // Update all waiting counts for barbers and customers
    await updateWaitingCounts();

    // ── 8. Respond ─────────────────────────────────────────────────────────────
    return res.status(200).json({
      success: true,
      queueId: queueId,
      ticketId: ticketId,
      barberId: selectedBarberId,
      startTime: now.toISOString(),
      endTime: new Date(now.getTime() + duration * 60 * 1000).toISOString(),
      message: "Request added to queue successfully.",
    });
  } catch (error) {
    console.error("Error in addRequestToQueue:", error);
    return res.status(500).json({
      error: error.message || "An error occurred while processing the request.",
    });
  }
});

/**
 * Cloud Function: getBarberQueue
 * Returns all PENDING queue entries assigned to the given barber,
 * organised by service category (FCFS within each category).
 *
 * Request body : { barberId: string }
 *
 * Response:
 * {
 *   success     : true,
 *   barberId    : string,
 *   totalCount  : number,
 *   categories  : [
 *     {
 *       categoryId   : string,
 *       categoryName : string,
 *       tickets      : [
 *         { ticketId, serviceId, serviceName, categoryId, categoryName, createdAt }
 *       ]
 *     }
 *   ]
 * }
 *
 * Queue logic
 * -----------
 *  • Tickets are grouped by service category.
 *  • Within each category the order is first-come-first-served (createdAt ASC).
 *  • Categories are ordered by the createdAt of their earliest pending ticket
 *    (the longest-waiting category surfaces first).
 */
exports.getBarberQueue = functions.https.onRequest(async (req, res) => {
  try {
    const {barberId} = req.body;

    // ── 1. Validate ────────────────────────────────────────────────────────────
    if (!barberId || typeof barberId !== "string") {
      return res.status(400).json({error: "Missing or invalid required field: barberId"});
    }

    // ── 2. Fetch Barber Profile & Handle Assignment ────────────────────────────
    const barberDoc = await db.collection("users").doc(barberId).get();
    if (!barberDoc.exists) {
      return res.status(404).json({error: "Barber not found."});
    }
    const barber = barberDoc.data();
    const myServices = barber.serviceIds || [];

    // Only assign new tickets if LoggedIn and not on Break
    if (barber.status !== "Break" && barber.status !== "Logout") {
      // Check if barber is currently free (no PENDING or In Progress tickets)
      const activeTickets = await db.collection("queue")
          .where("barberId", "==", barberId)
          .where("status", "in", ["PENDING", "In Progress"])
          .limit(1)
          .get();

      if (activeTickets.empty) {
        // Attempt Assignment: Find unassigned tickets
        const unassignedSnap = await db.collection("queue")
            .where("barberId", "==", null)
            .where("status", "==", "PENDING")
            .orderBy("createdAt", "asc")
            .get();

        if (!unassignedSnap.empty) {
          // Rule 1 & 2 Check: Initial Phase vs. Completion Phase
          const ordersSinceLogin = await db.collection("queue")
              .where("barberId", "==", barberId)
              .where("status", "in", ["PENDING", "COMPLETED", "CANCELLED"])
              .where("createdAt", ">=", barber.lastLoginAt)
              .limit(1)
              .get();
          const isFirstOrder = ordersSinceLogin.empty;

          const loggedInSnap = await db.collection("users")
              .where("role", "==", "DEFAULT")
              .where("status", "==", "LoggedIn")
              .where("is_suspended", "==", false)
              .where("is_delete", "==", false)
              .get();

          const sortedLoggedIn = loggedInSnap.docs
              .map((d) => ({id: d.id, ...d.data()}))
              .sort((a, b) => {
                const aTime = a.lastLoginAt instanceof Timestamp ? a.lastLoginAt.toMillis() : 0;
                const bTime = b.lastLoginAt instanceof Timestamp ? b.lastLoginAt.toMillis() : 0;
                return aTime - bTime;
              });

          // Check if all logged-in barbers have had their first order since login
          const firstOrdersStatus = await Promise.all(
              sortedLoggedIn.map(async (b) => {
                const q = await db.collection("queue")
                    .where("barberId", "==", b.id)
                    .where("createdAt", ">=", b.lastLoginAt)
                    .limit(1)
                    .get();
                return !q.empty;
              }),
          );
          const initialPhaseOver = firstOrdersStatus.every((v) => v);

          let targetDoc = null;
          const myRank = sortedLoggedIn.findIndex((b) => b.id === barberId);

          if (!initialPhaseOver && isFirstOrder && myRank !== -1) {
            console.log("Rule 1: Initial Assignment (mapped to absolute login order)");
            // Search through all unassigned tickets for the first one that matches the barber's services
            targetDoc = unassignedSnap.docs.find((doc) => myServices.includes(doc.data().serviceId));

            if (targetDoc) {
              console.log("Found matching service:", targetDoc.data().serviceId);
            }
          } else {
            console.log("Rule 2 & 4: FCFS or Fair distribution for limited services");
            const oldestMatch = unassignedSnap.docs.find((d) => myServices.includes(d.data().serviceId));
            if (oldestMatch) {
              const svcId = oldestMatch.data().serviceId;
              const svcBarbers = loggedInSnap.docs.filter((d) => (d.data().serviceIds || []).includes(svcId));

              if (svcBarbers.length <= 2) {
                const sortedSvcBarbers = svcBarbers
                    .map((d) => ({id: d.id, ...d.data()}))
                    .sort((a, b) => {
                      const aTime = a.lastLoginAt instanceof Timestamp ? a.lastLoginAt.toMillis() : 0;
                      const bTime = b.lastLoginAt instanceof Timestamp ? b.lastLoginAt.toMillis() : 0;
                      return aTime - bTime;
                    });
                const mySvcRank = sortedSvcBarbers.findIndex((b) => b.id === barberId);

                let skipForBetter = false;
                for (let i = 0; i < mySvcRank; i++) {
                  const otherId = sortedSvcBarbers[i].id;
                  const op = await db.collection("queue")
                      .where("barberId", "==", otherId)
                      .where("status", "in", ["PENDING", "In Progress"])
                      .limit(1)
                      .get();
                  if (op.empty) {
                    skipForBetter = true;
                    break;
                  }
                }
                if (!skipForBetter) targetDoc = oldestMatch;
              } else {
                targetDoc = oldestMatch;
              }
            }
          }

          if (targetDoc) {
            await targetDoc.ref.update({
              barberId: barberId,
              updatedAt: Timestamp.now(),
            });
            console.log(`Assigned ticket ${targetDoc.data().ticketId} to barber ${barberId}`);
          }
        }
      }

      // ── Transition oldest PENDING to In Progress ──
      const allActiveTickets = await db.collection("queue")
          .where("barberId", "==", barberId)
          .where("status", "in", ["PENDING", "In Progress"])
          .orderBy("createdAt", "asc")
          .get();

      if (!allActiveTickets.empty) {
        const hasInProgress = allActiveTickets.docs.some((d) => d.data().status === "In Progress");
        if (!hasInProgress) {
          const oldestTicket = allActiveTickets.docs[0];
          await oldestTicket.ref.update({
            status: "In Progress",
            updatedAt: Timestamp.now(),
          });
          console.log(`Updated ticket ${oldestTicket.data().ticketId} to "In Progress"`);
        }
      }

      // Update waiting counts
      await updateWaitingCounts();
    }

    // ── 3. Fetch PENDING or IN PROGRESS tickets for this barber ────
    const queueSnapshot = await db.collection("queue")
        .where("barberId", "==", barberId)
        .where("status", "in", ["PENDING", "In Progress"])
        .orderBy("createdAt", "asc")
        .get();

    if (queueSnapshot.empty) {
      return res.status(200).json({
        success: false,
        message: "No pending queue",
      });
    }

    const tickets = queueSnapshot.docs.map((doc) => ({
      docId: doc.id,
      ...doc.data(),
    }));

    // ── 3. Batch-fetch service docs for unique serviceIds ──────────────────────
    const uniqueServiceIds = [...new Set(tickets.map((t) => t.serviceId))];
    const serviceMap = {}; // serviceId → { categoryId, categoryName }

    await Promise.all(
        uniqueServiceIds.map(async (sid) => {
          const snap = await db.collection("services").doc(sid).get();
          if (snap.exists) {
            const d = snap.data();
            const categorySnap = await db.collection("serviceCategories").doc(d.categoryId).get();
            const catName = categorySnap.exists ? (categorySnap.data().name || "Uncategorised") : "Uncategorised";

            serviceMap[sid] = {
              categoryId: d.categoryId || "uncategorised",
              categoryName: catName,
            };
          } else {
            serviceMap[sid] = {categoryId: "uncategorised", categoryName: "Uncategorised"};
          }
        }),
    );

    // ── 4. Respond ─────────────────────────────────────────────────────────────
    const firstTicket = tickets[0];
    const svc = serviceMap[firstTicket.serviceId] || {};

    return res.status(200).json({
      success: true,
      barberId: barberId,
      totalCount: tickets.length,

      // Ticket specific details (Flat structure)
      docId: firstTicket.docId,
      ticketId: firstTicket.ticketId,
      userId: firstTicket.userId || null,
      serviceId: firstTicket.serviceId,
      serviceName: firstTicket.serviceName,
      categoryId: svc.categoryId || "uncategorised",
      categoryName: svc.categoryName || "Uncategorised",
      status: firstTicket.status || "PENDING",

      message: "Ticket fetched successfully",
    });
  } catch (error) {
    console.error("Error in getBarberQueue:", error);
    return res.status(500).json({
      error: error.message || "An error occurred while fetching the barber queue.",
    });
  }
});

/**
 * Cloud Function: completeRequest
 * Marks a PENDING queue entry as COMPLETED.
 *
 * Request body: { barberId, ticketId, serviceId, categoryId }
 *
 * Response:
 * {
 *   success: true,
 *   message: "Service request completed successfully.",
 *   waitingListCount: number
 * }
 */
exports.completeRequest = functions.https.onRequest(async (req, res) => {
  try {
    const {barberId, ticketId, serviceId} = req.body;

    // ── 1. Validate ────────────────────────────────────────────────────────────
    const required = ["barberId", "ticketId", "serviceId"];
    for (const field of required) {
      if (!req.body[field]) {
        return res.status(400).json({error: `Missing required field: ${field}`});
      }
    }

    // ── 2. Find and update the ticket ──────────────────────────────────────────
    const querySnapshot = await db.collection("queue")
        .where("barberId", "==", barberId)
        .where("ticketId", "==", ticketId)
        .where("serviceId", "==", serviceId)
        .where("status", "in", ["PENDING", "In Progress"])
        .limit(1)
        .get();

    if (querySnapshot.empty) {
      return res.status(404).json({
        error: "Active ticket not found with provided identifiers.",
      });
    }

    const docRef = querySnapshot.docs[0].ref;
    await docRef.update({
      status: "COMPLETED",
      updatedAt: Timestamp.now(),
    });

    // Update all waiting counts for barbers and customers
    await updateWaitingCounts();

    // ── 3. Count remaining active tickets for this barber ────────────────────
    // const remainingSnapshot = await db.collection("queue")
    //   .where("barberId", "==", barberId)
    //   .where("status", "in", ["PENDING", "In Progress"])
    //   .get();

    // const waitingListCount = remainingSnapshot.size;

    const userDoc = await db.collection("users").doc(barberId).get();

    let waitingCount = 0;

    if (userDoc.exists) {
      waitingCount = userDoc.data().waitingCount || 0;
    }

    return res.status(200).json({
      success: true,
      message: "Service request completed successfully.",
      waitingCount: waitingCount,
    });
  } catch (error) {
    console.error("Error in completeRequest:", error);
    return res.status(500).json({
      error: error.message || "An error occurred while completing the request.",
    });
  }
});

/**
 * Cloud Function: loginUser
 * Authenticates a user (specifically barbers) using email and plain-text password.
 * Compares the password with the hashed version in Firestore.
 *
 * Request body: { email, password }
 */
exports.loginUser = functions.https.onRequest(async (req, res) => {
  try {
    const {email, password} = req.body;

    if (!email || !password) {
      return res.status(400).json({
        status: false,
        message: "Email and password are required.",
      });
    }

    // 1. Find the user by email
    const usersSnap = await db.collection("users")
        .where("email", "==", email)
        .limit(1)
        .get();

    if (usersSnap.empty) {
      return res.status(401).json({
        status: false,
        message: "Invalid email or password.",
      });
    }

    const userDoc = usersSnap.docs[0];
    const userData = userDoc.data();

    // 2. Check if user is active
    if (userData.is_delete === true || userData.is_suspended === true) {
      return res.status(403).json({
        status: false,
        message: "Your account is suspended or has been deleted.",
      });
    }

    // 3. Compare the provided password with the stored hash
    const isMatch = await bcrypt.compare(password, userData.password || "");

    if (!isMatch) {
      return res.status(401).json({
        status: false,
        message: "Invalid email or password.",
      });
    }

    await userDoc.ref.update({
      lastLoginAt: Timestamp.now(),
      status: "LoggedIn",
    });

    // 4. Return success and safe user data (exclude password)
    // eslint-disable-next-line no-unused-vars
    const {password: _, ...safeUserData} = userData;
    safeUserData.id = userDoc.id;

    console.log(`User logged in: ${email} (${userDoc.id})`);

    return res.status(200).json({
      status: true,
      message: "Login successful.",
      user: safeUserData,
    });
  } catch (error) {
    console.error("Error in loginUser:", error);
    return res.status(500).json({
      status: false,
      message: error.message || "An error occurred while processing the login request.",
    });
  }
});
