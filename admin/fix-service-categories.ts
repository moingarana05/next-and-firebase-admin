import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, updateDoc } from "firebase/firestore";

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

async function fixCategories() {
    console.log("Fetching data...");
    const catSnap = await getDocs(collection(db, "serviceCategories"));
    const categories = catSnap.docs.map(d => ({ id: d.id, name: d.data().name }));

    const servSnap = await getDocs(collection(db, "services"));

    console.log(`Found ${categories.length} categories and ${servSnap.size} services.`);

    for (const servDoc of servSnap.docs) {
        const service = servDoc.data();
        if (service.categoryId) {
            console.log(`Service ${service.name} already assigned to ${service.categoryId}`);
            continue;
        }

        let targetCatId = "";
        const name = service.name.toLowerCase();

        // Smart mapping based on name
        if (name.includes("beard")) {
            targetCatId = categories.find(c => c.name.toLowerCase().includes("beard"))?.id || "";
        } else if (name.includes("fade")) {
            targetCatId = categories.find(c => c.name.toLowerCase().includes("fade"))?.id || "";
        } else if (name.includes("cut") || name.includes("buzz") || name.includes("shave")) {
            targetCatId = categories.find(c => c.name.toLowerCase().includes("cuts") || c.name.toLowerCase().includes("all over"))?.id || "";
        }

        // Default to first category if no match
        if (!targetCatId && categories.length > 0) {
            targetCatId = categories[0].id;
        }

        if (targetCatId) {
            console.log(`Assigning ${service.name} to category ${targetCatId}`);
            await updateDoc(doc(db, "services", servDoc.id), { categoryId: targetCatId });
        }
    }

    console.log("Done fixing categories.");
    process.exit(0);
}

fixCategories();
