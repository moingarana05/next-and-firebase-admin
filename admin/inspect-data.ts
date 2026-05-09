import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";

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

async function inspectServices() {
    console.log("--- Categories ---");
    const catSnap = await getDocs(collection(db, "serviceCategories"));
    catSnap.forEach(doc => {
        console.log(`CAT ID: ${doc.id} | Name: ${doc.data().name}`);
    });

    console.log("\n--- Services (first 10) ---");
    const servSnap = await getDocs(collection(db, "services"));
    servSnap.docs.slice(0, 10).forEach(doc => {
        const data = doc.data();
        console.log(`SERV ID: ${doc.id} | Name: ${data.name} | CategoryId: ${data.categoryId}`);
    });

    const unassigned = servSnap.docs.filter(d => !d.data().categoryId);
    console.log(`\nTotal Services: ${servSnap.size}`);
    console.log(`Unassigned Services: ${unassigned.length}`);

    process.exit(0);
}

inspectServices();
