import { db } from "../utils/firebase";
import {
    collection,
    getDocs,
    getDoc,
    doc,
    addDoc,
    updateDoc,
    deleteDoc
} from "firebase/firestore";

export const chairAPI = {
    getAll: async () => {
        const querySnapshot = await getDocs(collection(db, "chairs"));
        const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        return { data: { success: 1, data: data } };
    },
    getById: async (id: string) => {
        const docSnap = await getDoc(doc(db, "chairs", id));
        const data = { id: docSnap.id, ...docSnap.data() };
        return { data: { success: 1, data: data } };
    },
    create: async (data: any) => {
        const docRef = await addDoc(collection(db, "chairs"), {
            ...data,
            createdAt: new Date(),
            updatedAt: new Date()
        });
        return { data: { success: 1, data: { id: docRef.id } } };
    },
    update: async (id: string, data: any) => {
        await updateDoc(doc(db, "chairs", id), {
            ...data,
            updatedAt: new Date()
        });
        return { data: { success: 1, message: "Chair updated successfully" } };
    },
    delete: async (id: string) => {
        await deleteDoc(doc(db, "chairs", id));
        return { data: { success: 1, message: "Chair deleted successfully" } };
    }
};
