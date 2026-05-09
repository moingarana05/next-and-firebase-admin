import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";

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

async function checkUsers() {
    console.log("Checking Firestore Users...");
    const usersSnapshot = await getDocs(collection(db, "users"));
    console.log(`Total users found: ${usersSnapshot.size}`);

    usersSnapshot.forEach(doc => {
        const data = doc.data();
        console.log(`ID: ${doc.id} | Email: ${data.email} | Username: ${data.username} | Role: ${data.role}`);
    });

    const adminQuery = query(collection(db, "users"), where("username", "==", "admin"));
    const adminSnapshot = await getDocs(adminQuery);
    console.log(`Admin query results: ${adminSnapshot.size}`);
    if (!adminSnapshot.empty) {
        console.log("Admin doc data:", adminSnapshot.docs[0].data());
    }

    process.exit(0);
}

checkUsers();
