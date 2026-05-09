import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";

// Firebase configuration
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
const auth = getAuth(app);

async function createAuthUsers() {
    console.log("Starting Auth User creation...");

    const usersSnapshot = await getDocs(collection(db, "users"));
    const defaultPassword = "12345678";

    for (const doc of usersSnapshot.docs) {
        const userData = doc.data();
        const email = userData.email;

        if (!email) {
            console.warn(`User ${doc.id} has no email, skipping.`);
            continue;
        }

        try {
            console.log(`Creating Auth user for: ${email}...`);
            await createUserWithEmailAndPassword(auth, email, defaultPassword);
            console.log(`Success: Auth user created for ${email}`);
        } catch (error: any) {
            if (error.code === 'auth/email-already-in-use') {
                console.log(`Skip: Auth user already exists for ${email}`);
            } else if (error.code === 'auth/configuration-not-found') {
                console.error("FATAL ERROR: Email/Password authentication is NOT enabled in your Firebase Console.");
                console.error("Please go to Authentication > Sign-in method and enable Email/Password.");
                process.exit(1);
            } else {
                console.error(`Error creating auth user for ${email}:`, error.message);
            }
        }
    }

    console.log("Auth User creation process finished.");
    process.exit(0);
}

createAuthUsers().catch(err => {
    console.error("Process failed:", err);
    process.exit(1);
});
