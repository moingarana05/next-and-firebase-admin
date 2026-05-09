import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc } from "firebase/firestore";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
import fs from "fs";
import path from "path";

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

const COLLECTIONS_PATH = "c:/Moin/NodeProjects/Bahra/collections of mongoDB";

const collectionMap: { [key: string]: string } = {
    "bahra.Users.json": "users",
    "bahra.ServiceCategory.json": "serviceCategories",
    "bahra.Service.json": "services",
    "bahra.Chair.json": "chairs",
    "bahra.Order.json": "orders",
    "bahra.OrderItem.json": "orderItems",
};

// Helper to convert MongoDB objects to Firestore format
function convertMongoToFirestore(obj: any): any {
    if (Array.isArray(obj)) {
        return obj.map(convertMongoToFirestore);
    } else if (obj !== null && typeof obj === 'object') {
        if (obj.$oid) return obj.$oid;
        if (obj.$date) return new Date(obj.$date);

        const newObj: any = {};
        for (const key in obj) {
            if (key === '_id') {
                // Flatten _id if it's an object with $oid
                newObj.id = obj._id.$oid || obj._id;
            } else {
                newObj[key] = convertMongoToFirestore(obj[key]);
            }
        }
        return newObj;
    }
    return obj;
}

async function importData() {
    console.log("Starting import from MongoDB collections...");

    for (const [fileName, firestoreName] of Object.entries(collectionMap)) {
        const filePath = path.join(COLLECTIONS_PATH, fileName);
        if (!fs.existsSync(filePath)) {
            console.warn(`File not found: ${filePath}`);
            continue;
        }

        console.log(`Importing ${fileName} into ${firestoreName}...`);
        const content = fs.readFileSync(filePath, 'utf8');
        const data = JSON.parse(content);

        for (const item of data) {
            const converted = convertMongoToFirestore(item);
            const docId = converted.id;
            delete converted.id; // We use it as the path ID

            try {
                await setDoc(doc(db, firestoreName, docId), converted);
            } catch (err: any) {
                console.error(`Error importing ${docId} into ${firestoreName}:`, err.message);
            }
        }
        console.log(`Completed importing ${firestoreName}.`);
    }

    // Handle Admin Auth creation separately as requested
    const adminEmail = "admin@admin.com";
    const adminPassword = "12345678";

    try {
        console.log(`Ensuring auth user for admin: ${adminEmail}...`);
        await createUserWithEmailAndPassword(auth, adminEmail, adminPassword);
        console.log("Admin auth user created.");
    } catch (error: any) {
        if (error.code === 'auth/email-already-in-use') {
            console.log("Admin auth user already exists.");
        } else if (error.code === 'auth/configuration-not-found') {
            console.warn("WARNING: Email/Password auth not enabled in Firebase Console. Please enable it.");
        } else {
            console.error("Error creating admin auth:", error.message);
        }
    }

    console.log("Import process finished.");
    process.exit(0);
}

importData().catch(err => {
    console.error("Import failed:", err);
    process.exit(1);
});
