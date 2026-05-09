import { NextResponse } from 'next/server';
import { db } from "@/utils/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";

// Helper to sanitize Firestore data
const sanitizeData = (data: any): any => {
    if (data === null || data === undefined) return data;

    if (typeof data === 'object' && data.seconds !== undefined && data.nanoseconds !== undefined) {
        const milliseconds = data.seconds * 1000 + data.nanoseconds / 1000000;
        return new Date(milliseconds).toISOString();
    }

    if (typeof data === 'object' && data['$numberLong'] !== undefined) {
        return Number(data['$numberLong']);
    }

    if (Array.isArray(data)) {
        return data.map(sanitizeData);
    }

    if (typeof data === 'object') {
        if (typeof data.toDate === 'function') {
            return data.toDate().toISOString();
        }

        const sanitized: any = {};
        for (const key in data) {
            sanitized[key] = sanitizeData(data[key]);
        }
        return sanitized;
    }

    return data;
};

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { serviceId } = body;

        if (!serviceId) {
            return NextResponse.json(
                { success: false, error: "Missing serviceId" },
                { status: 400 }
            );
        }

        // ── 1. Fetch LoggedIn Barbers ──────────────────────────────────────────
        const barbersQuery = query(
            collection(db, "users"), 
            where("role", "==", "DEFAULT"),
            where("status", "==", "LoggedIn"),
            where("is_delete", "==", false),
            where("is_suspended", "==", false)
        );
        
        const querySnapshot = await getDocs(barbersQuery);
        const allBarbers = querySnapshot.docs.map(doc => ({ 
            id: doc.id, 
            ...sanitizeData(doc.data()) 
        }));

        // ── 2. Filter by Service and Availability ──────────────────────────────
        const now = new Date();
        const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' });
        const currentTime = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

        const availableBarbers = allBarbers.filter((barber: any) => {
            // Check if barber provides the service
            if (!barber.serviceIds || !barber.serviceIds.includes(serviceId)) {
                return false;
            }

            // Check availability for the current day
            const dayInfo = barber.availability?.[currentDay];
            if (!dayInfo || !dayInfo.available) {
                return false;
            }

            // Check if current time is within working hours
            const { start, end } = dayInfo;
            if (start && end) {
                return currentTime >= start && currentTime <= end;
            }

            return true; // If no start/end specified but marked available
        });

        return NextResponse.json({ 
            success: true, 
            data: availableBarbers,
            meta: {
                day: currentDay,
                time: currentTime
            }
        });
    } catch (error: any) {
        console.error("Error in getAvailableBarbers:", error);
        return NextResponse.json(
            { success: false, error: error.message || "Failed to fetch available barbers" },
            { status: 500 }
        );
    }
}
