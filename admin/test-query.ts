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

async function testQuery() {
    try {
        const q = query(collection(db, "users"), where("username", "==", "admin"));
        const snap = await getDocs(q);
        console.log(`Found docs: ${snap.size}`);
        snap.forEach(doc => {
            console.log(doc.id, doc.data().email);
        });
    } catch (err) {
        console.error("Query failed:", err);
    }
    process.exit(0);
}
testQuery();
