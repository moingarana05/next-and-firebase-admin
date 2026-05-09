import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, updateDoc, doc } from "firebase/firestore";
import bcrypt from "bcryptjs";

const firebaseConfig = {
    apiKey: "AIzaSyDk84NHs2GOa7bk2voi8OfBT5ItLfIKEq4",
    authDomain: "bahra-keshav.firebaseapp.com",
    projectId: "bahra-keshav",
    storageBucket: "bahra-keshav.firebasestorage.app",
    messagingSenderId: "64513749260",
    appId: "1:64513749260:web:d34eb380509b3bcc0fd929"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function migratePasswords() {
    console.log("Starting Password Migration to bcryptjs...");
    try {
        const usersSnapshot = await getDocs(collection(db, "users"));
        console.log(`Found ${usersSnapshot.size} total users.`);

        let migratedCount = 0;
        let skippedCount = 0;

        for (const userDoc of usersSnapshot.docs) {
            const data = userDoc.data();
            const password = data.password;

            if (!password) {
                console.log(`Skipping User ${userDoc.id}: No password found.`);
                skippedCount++;
                continue;
            }

            // Check if it's already a bcrypt hash (starts with $2a$, $2b$, or $2y$)
            if (typeof password === 'string' && password.startsWith("$2a$")) {
                console.log(`Skipping User ${userDoc.id}: Password appears already hashed.`);
                skippedCount++;
                continue;
            }

            // Hash the password
            console.log(`Hashing password for User ${userDoc.id}...`);
            const salt = bcrypt.genSaltSync(10);
            const hashedPassword = bcrypt.hashSync(password, salt);

            // Update in Firestore
            await updateDoc(doc(db, "users", userDoc.id), {
                password: hashedPassword
            });
            migratedCount++;
            console.log(`Successfully migrated User ${userDoc.id}.`);
        }

        console.log("Migration Complete!");
        console.log(`Total migrated: ${migratedCount}`);
        console.log(`Total skipped: ${skippedCount}`);
    } catch (error) {
        console.error("Migration failed with error:", error);
    }
    process.exit(0);
}

migratePasswords();
