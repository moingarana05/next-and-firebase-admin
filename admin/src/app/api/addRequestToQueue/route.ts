import { NextResponse } from 'next/server';
import { db } from "@/utils/firebase";
import { 
    collection, 
    getDocs, 
    getDoc, 
    doc, 
    addDoc, 
    query, 
    where, 
    Timestamp,
    orderBy,
    limit
} from "firebase/firestore";

/**
 * Assigns the next available ticket number in the range 1-100 (prefix ORD-).
 * A number is considered "in use" when its ticket is not COMPLETED or CANCELLED.
 */
async function generateUniqueTicketId() {
    const MAX_TICKETS = 100;

    // Fetch all active (non-completed, non-cancelled) ticket numbers
    const q = query(
        collection(db, "queue"),
        where("status", "not-in", ["COMPLETED", "CANCELLED"])
    );
    
    const activeSnapshot = await getDocs(q);

    const usedNumbers = new Set<number>();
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
        `Queue is at full capacity. All ${MAX_TICKETS} ticket slots are currently in use.`
    );
}

export async function POST(request: Request) {
    try {
        const data = await request.json();

        // ── 1. Validation ──────────────────────────────────────────────────────────
        const requiredFields = [
            "paymentId", "price", "serviceId", "serviceName", "status",
        ];

        for (const field of requiredFields) {
            if (data[field] === undefined || data[field] === null || data[field] === "") {
                return NextResponse.json({ error: `Missing required field: ${field}` }, { status: 400 });
            }
        }

        if (typeof data.price !== "number") {
            return NextResponse.json({ error: "The 'price' field must be a number." }, { status: 400 });
        }

        const stringFields = ["paymentId", "serviceId", "serviceName", "status"];
        for (const field of stringFields) {
            if (typeof data[field] !== "string") {
                return NextResponse.json({ error: `The '${field}' field must be a string.` }, { status: 400 });
            }
        }

        const validStatuses = ["COMPLETED", "CANCELLED", "PENDING"];
        if (!validStatuses.includes(data.status)) {
            return NextResponse.json({
                error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
            }, { status: 400 });
        }

        // ── 2. Barber Assignment ────────────────────────────────────────────────────
        let selectedBarberId = data.barberId || null;

        if (selectedBarberId) {
            // Specific barber chosen — verify they exist and are not suspended
            const barberDoc = await getDoc(doc(db, "users", selectedBarberId));
            if (!barberDoc.exists() || barberDoc.data().is_suspended === true) {
                return NextResponse.json({
                    error: `Barber with id '${selectedBarberId}' is not available.`,
                }, { status: 400 });
            }
        } else {
            selectedBarberId = null;
        }

        // ── 3. Fetch service duration ───────────────────────────────────────────────
        let duration = 20; // default fallback in minutes

        const serviceDoc = await getDoc(doc(db, "services", data.serviceId));
        if (serviceDoc.exists() && typeof serviceDoc.data().duration === "number") {
            duration = serviceDoc.data().duration;
        }

        // ── 4. Compute time fields ─────────────────────────────────────────────────
        const now = new Date();
        const startTime = Timestamp.fromDate(now);
        const endTime = Timestamp.fromDate(new Date(now.getTime() + duration * 60 * 1000));

        // ── 5. Assign the next available ticket number (ORD-1 … ORD-100) ──────────
        const ticketId = await generateUniqueTicketId();

        // ── 6. Build queue document ────────────────────────────────────────────────
        const queueData = {
            paymentId: data.paymentId,
            price: data.price,
            serviceId: data.serviceId,
            serviceName: data.serviceName,
            barberId: selectedBarberId,
            ticketId: ticketId,
            status: data.status,
            duration: duration,
            startTime: startTime,
            endTime: endTime,
            createdAt: Timestamp.now(),
            updatedAt: Timestamp.now(),
        };

        // ── 7. Write to Firestore ──────────────────────────────────────────────────
        const queueRef = await addDoc(collection(db, "queue"), queueData);
        const queueId = queueRef.id;

        // ── 8. Respond ─────────────────────────────────────────────────────────────
        return NextResponse.json({
            success: true,
            queueId: queueId,
            ticketId: ticketId,
            barberId: selectedBarberId,
            startTime: now.toISOString(),
            endTime: new Date(now.getTime() + duration * 60 * 1000).toISOString(),
            message: "Request added to queue successfully.",
        });
    } catch (error: any) {
        console.error("Error in addRequestToQueue:", error);
        return NextResponse.json({
            error: error.message || "An error occurred while processing the request.",
        }, { status: 500 });
    }
}
