import { db } from "../utils/firebase";
import {
    collection,
    getDocs,
    getDoc,
    doc,
    addDoc,
    updateDoc,
    deleteDoc,
    Timestamp
} from "firebase/firestore";

// Helper to sanitize Firestore data (Fixes Timestamps and MongoDB $numberLong objects)
const sanitizeData = (data: any): any => {
    if (data === null || data === undefined) return data;

    // Handle Firebase Timestamps (both instances and plain objects)
    if (data instanceof Timestamp) {
        return data.toDate().toISOString();
    }

    // Handle plain timestamp objects from migrated data {_seconds, _nanoseconds}
    if (typeof data === 'object' && data._seconds !== undefined && data._nanoseconds !== undefined) {
        const milliseconds = data._seconds * 1000 + data._nanoseconds / 1000000;
        return new Date(milliseconds).toISOString();
    }

    // Handle MongoDB $numberLong objects (common in exported JSON)
    if (typeof data === 'object' && data['$numberLong'] !== undefined) {
        return Number(data['$numberLong']);
    }

    if (Array.isArray(data)) {
        return data.map(sanitizeData);
    }

    if (typeof data === 'object') {
        const sanitized: any = {};
        for (const key in data) {
            sanitized[key] = sanitizeData(data[key]);
        }
        return sanitized;
    }

    return data;
};

export const serviceAPI = {
    getAll: async () => {
        const querySnapshot = await getDocs(collection(db, "services"));
        const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...sanitizeData(doc.data()) }));
        return { data: { success: 1, data: data } };
    },
    getById: async (id: string) => {
        const docSnap = await getDoc(doc(db, "services", id));
        if (!docSnap.exists()) return { data: { success: 0, message: "Service not found" } };
        const data = { id: docSnap.id, ...sanitizeData(docSnap.data()) };
        return { data: { success: 1, data: data } };
    },
    create: async (data: any) => {
        const docRef = await addDoc(collection(db, "services"), { ...data, createdAt: new Date() });
        return { data: { success: 1, data: { id: docRef.id } } };
    },
    update: async (id: string, data: any) => {
        await updateDoc(doc(db, "services", id), data);
        return { data: { success: 1, message: "Service updated successfully" } };
    },
    delete: async (id: string) => {
        await deleteDoc(doc(db, "services", id));
        return { data: { success: 1, message: "Service deleted successfully" } };
    },

    // Category Endpoints
    getCategories: async () => {
        const [catSnap, servSnap] = await Promise.all([
            getDocs(collection(db, "serviceCategories")),
            getDocs(collection(db, "services"))
        ]);

        const services = servSnap.docs.map(doc => ({ id: doc.id, ...sanitizeData(doc.data()) }));
        const categories = catSnap.docs.map(doc => {
            const catData = sanitizeData(doc.data());
            return {
                id: doc.id,
                ...catData,
                services: services.filter(s => s.categoryId === doc.id)
            };
        });

        return { data: { success: 1, data: categories } };
    },
    getCategoryById: async (id: string) => {
        const docSnap = await getDoc(doc(db, "serviceCategories", id));
        if (!docSnap.exists()) return { data: { success: 0, message: "Category not found" } };
        const data = { id: docSnap.id, ...sanitizeData(docSnap.data()) };
        return { data: { success: 1, data: data } };
    },
    createCategory: async (name: string) => {
        const docRef = await addDoc(collection(db, "serviceCategories"), { name, createdAt: new Date() });
        return { data: { success: 1, data: { id: docRef.id } } };
    },
    updateCategory: async (id: string, name: string) => {
        await updateDoc(doc(db, "serviceCategories", id), { name });
        return { data: { success: 1, message: "Category updated successfully" } };
    },
    deleteCategory: async (id: string) => {
        await deleteDoc(doc(db, "serviceCategories", id));
        return { data: { success: 1, message: "Category deleted successfully" } };
    },
};
