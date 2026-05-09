import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc, getDocs, Timestamp } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyAw5_BfPPiuzcxzSPQRAi2VQKzERf8L_vA",
    authDomain: "mybarberkioskapp.firebaseapp.com",
    projectId: "mybarberkioskapp",
    storageBucket: "mybarberkioskapp.firebasestorage.app",
    messagingSenderId: "833951657954",
    appId: "1:833951657954:web:9bc77c8ffbe9e0ad6f93bb"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function seedQueue() {
    console.log("Starting Queue seed...");

    try {
        // 1. Fetch Services and Barbers
        const servicesSnapshot = await getDocs(collection(db, "services"));
        const services = servicesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));

        const barbersSnapshot = await getDocs(collection(db, "users"));
        const barbers = barbersSnapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() } as any))
            .filter(user => user.role === "ADMIN" || user.role === "BARBER");

        if (services.length === 0) {
            console.error("No services found. Run seed-firebase.ts first.");
            return;
        }

        const statuses = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"];

        // 2. Create 10 random queue items
        for (let i = 0; i < 10; i++) {
            const service = services[Math.floor(Math.random() * services.length)];
            const barber = barbers.length > 0 ? barbers[Math.floor(Math.random() * barbers.length)] : null;
            const status = statuses[Math.floor(Math.random() * statuses.length)];

            const ticketId = Math.random().toString(36).substring(2, 8).toUpperCase();
            const createdAt = new Date();
            // Stagger created times slightly
            createdAt.setMinutes(createdAt.getMinutes() - Math.floor(Math.random() * 120));

            const duration = service.duration || 30;
            const startTime = new Date(createdAt);
            const endTime = new Date(startTime.getTime() + duration * 60000);

            const queueItem = {
                ticketId,
                barberId: barber ? barber.id : null,
                serviceId: service.id,
                serviceName: service.name,
                duration,
                startTime: Timestamp.fromDate(startTime),
                endTime: Timestamp.fromDate(endTime),
                status,
                price: service.price || 0,
                createdAt: Timestamp.fromDate(createdAt),
                updatedAt: Timestamp.fromDate(new Date())
            };

            const docRef = await addDoc(collection(db, "queue"), queueItem);
            console.log(`Added queue item ${ticketId} (${service.name}) - ID: ${docRef.id}`);
        }

        console.log("Queue seeding completed successfully!");
    } catch (error) {
        console.error("Error seeding queue:", error);
    } finally {
        process.exit(0);
    }
}

seedQueue();
