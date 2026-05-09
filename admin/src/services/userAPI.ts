import { db } from "../utils/firebase";
import {
    collection,
    getDocs,
    getDoc,
    doc,
    addDoc,
    updateDoc,
    deleteDoc,
    Timestamp,
    query,
    where
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage, auth } from "../utils/firebase";
import bcrypt from "bcryptjs";

// Helper to convert Firebase Timestamps to ISO strings recursively
const sanitizeData = (data: any): any => {
    if (data === null || data === undefined) return data;
    if (data instanceof Timestamp) return data.toDate().toISOString();
    if (Array.isArray(data)) return data.map(sanitizeData);
    if (typeof data === 'object') {
        const sanitized: any = {};
        for (const key in data) {
            sanitized[key] = sanitizeData(data[key]);
        }
        return sanitized;
    }
    return data;
};

export const getUsersAPI = async () => {
    // Build the query with an optional "where" clause for filtering suspended users
    const usersQuery = query(collection(db, "users"), where("role", "==", "DEFAULT"), where("is_delete", "==", false));

    const querySnapshot = await getDocs(usersQuery);
    const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...sanitizeData(doc.data()) }));

    return { data: { success: 1, data: data } };
};

export const addUserAPI = async (data: any) => {
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(data.password, salt);

    const docRef = await addDoc(collection(db, "users"), {
        ...data,
        password: hashedPassword,
        role: data.role || 'DEFAULT',
        createdAt: new Date(),
        updatedAt: new Date(),
        is_delete: false,
        is_suspended: false
    });
    return { data: { success: 1, data: { id: docRef.id } } };
};

export const editUserAPI = async (id: string, data: any) => {
    const updateData = { ...data, updatedAt: new Date() };

    // If password is included in the update, hash it
    if (updateData.password) {
        const salt = bcrypt.genSaltSync(10);
        updateData.password = bcrypt.hashSync(updateData.password, salt);
    }

    const userRef = doc(db, "users", id);
    await updateDoc(userRef, updateData);
    return { data: { success: 1, message: "User updated successfully" } };
};

export const deleteUserAPI = async (id: string) => {
    const userRef = doc(db, "users", id);
    await updateDoc(userRef, { is_delete: true });
    return { data: { success: 1, message: "User deleted successfully" } };
};

export const getUserByIdAPI = async (id: string) => {
    const userRef = doc(db, "users", id);
    const docSnap = await getDoc(userRef);
    if (docSnap.exists()) {
        const data = { id: docSnap.id, ...sanitizeData(docSnap.data()) };
        return { data: { success: 1, data: data } };
    }
    return { data: { success: 0, message: "User not found" } };
};

export const updateUserProfileAPI = async (id: string, data: any) => {
    const userRef = doc(db, "users", id);
    await updateDoc(userRef, {
        ...data,
        updatedAt: new Date()
    });
    return { data: { success: 1, message: "Profile updated successfully" } };
};

export const suspendUserAPI = async (id: string, suspend: boolean) => {
    const userRef = doc(db, "users", id);
    await updateDoc(userRef, { is_suspended: suspend });
    return { data: { success: 1, message: `User ${suspend ? 'suspended' : 'activated'} successfully` } };
};

export const resetUserPasswordAPI = async (id: string, data: any) => {
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(data.newPassword, salt);

    const userRef = doc(db, "users", id);
    await updateDoc(userRef, {
        password: hashedPassword,
        updatedAt: new Date()
    });
    return { data: { success: 1, message: "Password reset successfully" } };
};

export const changeUserPasswordAPI = async (data: any) => {
    let user = auth.currentUser;

    if (!user) {
        if (!data.email) {
            throw new Error("No user logged in and no email provided for re-authentication");
        }
        // If no user is logged in to the SDK, we sign them in with the provided credentials.
        // This serves as both validation of the old password AND populates auth.currentUser.
        const { signInWithEmailAndPassword, EmailAuthProvider, reauthenticateWithCredential, updatePassword } = await import("firebase/auth");
        const userCredential = await signInWithEmailAndPassword(auth, data.email, data.oldPassword);
        user = userCredential.user;
    } else {
        // If user IS logged in, we re-authenticate to ensure the session is fresh/safe for password change
        const { EmailAuthProvider, reauthenticateWithCredential, updatePassword } = await import("firebase/auth");
        const credential = EmailAuthProvider.credential(user.email || data.email, data.oldPassword);
        await reauthenticateWithCredential(user, credential);
    }

    // 2. Update Firebase Auth Password
    const { updatePassword } = await import("firebase/auth");
    await updatePassword(user, data.newPassword);

    // 3. Update Firestore (optional, keeping consistent with legacy logic)
    // Note: We search by email because the auth.currentUser.uid might differ from 
    // the Firestore ID (depending on how users were created/migrated).
    const emailToSearch = user.email || data.email;
    const q = query(collection(db, "users"), where("email", "==", emailToSearch));
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
        const userDoc = querySnapshot.docs[0];
        const salt = bcrypt.genSaltSync(10);
        const hashedPassword = bcrypt.hashSync(data.newPassword, salt);
        await updateDoc(userDoc.ref, {
            password: hashedPassword,
            updatedAt: new Date()
        });
    }

    return { data: { success: 1, message: "Password changed successfully" } };
};

export const uploadFileAPI = async (file: File) => {
    try {
        // Upload to Firebase Storage instead of base64
        const fileRef = ref(storage, `users/${Date.now()}_${file.name}`);
        await uploadBytes(fileRef, file);
        const downloadURL = await getDownloadURL(fileRef);

        return { data: { success: 1, data: { url: downloadURL } } };
    } catch (error) {
        console.error('Error uploading file:', error);
        throw error;
    }
};
