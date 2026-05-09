import { db } from "../utils/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp, getDoc, doc } from "firebase/firestore";

// Helper to convert Firebase Timestamps to ISO strings recursively
const sanitizeData = (data: any): any => {
    if (data === null || data === undefined) return data;
    if (data instanceof Timestamp) return data.toDate().toISOString();
    if (Array.isArray(data)) return data.map(sanitizeData);
    if (typeof data === 'object') {
        if (data.$numberLong) return Number(data.$numberLong);
        if (data.$oid) return data.$oid;
        if (data.$date) return new Date(data.$date).toISOString();

        const sanitized: any = {};
        for (const key in data) {
            sanitized[key] = sanitizeData(data[key]);
        }
        return sanitized;
    }
    return data;
};

export const orderAPI = {
    adminGetQueue: async (filters: any = {}) => {
        let constraints: any[] = [];

        if (filters.startDate) {
            constraints.push(where("createdAt", ">=", new Date(filters.startDate)));
        }

        if (filters.endDate) {
            const endDate = new Date(filters.endDate);
            endDate.setHours(23, 59, 59, 999);
            constraints.push(where("createdAt", "<=", endDate));
        }

        if (filters.status) {
            constraints.push(where("status", "==", filters.status));
        }

        if (filters.barberId) {
            constraints.push(where("barberId", "==", filters.barberId));
        }

        const q = query(collection(db, "queue"), ...constraints);
        const querySnapshot = await getDocs(q);

        const queueData = await Promise.all(querySnapshot.docs.map(async (docSnap) => {
            const data = sanitizeData(docSnap.data());
            const id = docSnap.id;

            // Fetch Barber
            let barber = { username: 'Unknown' };
            if (data.barberId) {
                try {
                    const barberDoc = await getDoc(doc(db, "users", data.barberId));
                    if (barberDoc.exists()) {
                        barber = sanitizeData(barberDoc.data());
                    }
                } catch (e) { console.error("Error fetching barber", e); }
            }

            // Fetch Service
            let service = { name: data.serviceName || 'Unknown' };
            if (data.serviceId && !data.serviceName) {
                try {
                    const serviceDoc = await getDoc(doc(db, "services", data.serviceId));
                    if (serviceDoc.exists()) {
                        service = sanitizeData(serviceDoc.data());
                    }
                } catch (e) { console.error("Error fetching service", e); }
            }

            return {
                id,
                ...data,
                order: { ticketId: data.ticketId || id.substring(0, 6).toUpperCase() },
                barber,
                service
            };
        }));

        // Sort by date descending
        queueData.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        return { data: { success: 1, data: queueData } };
    },

    // Alias for compatibility
    getAdminQueue: async () => {
        return orderAPI.adminGetQueue({});
    },

    getReports: async (filters: any = {}) => {
        return orderAPI.getAdminReports(filters);
    },

    getAdminReports: async (filters: any = {}) => {
        // Fetch COMPLETED items and filter by various criteria on the client side
        // to avoid Firestore composite index requirements.
        const q = query(collection(db, "queue"), where("status", "==", "COMPLETED"));
        const querySnapshot = await getDocs(q);

        let completedItems = await Promise.all(querySnapshot.docs.map(async (docSnap) => {
            const data = sanitizeData(docSnap.data());

            let barber = { username: 'Unknown' };
            if (data.barberId) {
                try {
                    const barberDoc = await getDoc(doc(db, "users", data.barberId));
                    if (barberDoc.exists()) barber = sanitizeData(barberDoc.data());
                } catch (e) { }
            }

            let service = { name: data.serviceName || 'Unknown' };
            if (data.serviceId && !data.serviceName) {
                try {
                    const serviceDoc = await getDoc(doc(db, "services", data.serviceId));
                    if (serviceDoc.exists()) service = sanitizeData(serviceDoc.data());
                } catch (e) { }
            }

            return {
                ...data,
                id: docSnap.id,
                barber,
                service
            };
        }));

        // Client-side Filtering
        if (filters.startDate) {
            const start = new Date(filters.startDate).getTime();
            completedItems = completedItems.filter((item: any) => new Date(item.createdAt).getTime() >= start);
        }
        if (filters.endDate) {
            const end = new Date(filters.endDate);
            end.setHours(23, 59, 59, 999);
            const endTime = end.getTime();
            completedItems = completedItems.filter((item: any) => new Date(item.createdAt).getTime() <= endTime);
        }
        if (filters.barberId) {
            completedItems = completedItems.filter((item: any) => item.barberId === filters.barberId);
        }
        if (filters.serviceId) {
            completedItems = completedItems.filter((item: any) => item.serviceId === filters.serviceId);
        }

        // Aggregation
        let totalRevenue = 0;
        const barberStats: any = {};
        const serviceStats: any = {};
        const hourlyStats: any = Array(24).fill(0).map((_, i) => ({ hour: i, count: 0 }));
        const dailyStats: any = {
            0: { name: 'Sunday', count: 0 },
            1: { name: 'Monday', count: 0 },
            2: { name: 'Tuesday', count: 0 },
            3: { name: 'Wednesday', count: 0 },
            4: { name: 'Thursday', count: 0 },
            5: { name: 'Friday', count: 0 },
            6: { name: 'Saturday', count: 0 }
        };

        completedItems.forEach((item: any) => {
            const price = Number(item.price) || 0;
            totalRevenue += price;

            // Barber Performance
            const bName = item.barber?.username || 'Unknown';
            if (!barberStats[bName]) barberStats[bName] = { name: bName, count: 0, revenue: 0 };
            barberStats[bName].count++;
            barberStats[bName].revenue += price;

            // Service Usage
            const sName = item.service?.name || 'Unknown';
            if (!serviceStats[sName]) serviceStats[sName] = { name: sName, count: 0, revenue: 0 };
            serviceStats[sName].count++;
            serviceStats[sName].revenue += price;

            // Peak Hours & Busy Days
            const createdDate = new Date(item.createdAt);
            const hour = createdDate.getHours();
            const day = createdDate.getDay();
            hourlyStats[hour].count++;
            dailyStats[day].count++;
        });

        const itemCount = completedItems.length;
        const averageOrderValue = itemCount > 0 ? totalRevenue / itemCount : 0;

        // Calculate Average Jobs per Day
        let jobsPerDay = 0;
        if (itemCount > 0) {
            const dates = completedItems.map(item => new Date(item.createdAt).toDateString());
            const uniqueDates = new Set(dates).size;
            jobsPerDay = itemCount / (uniqueDates || 1);
        }

        const reportData = {
            totalRevenue,
            itemCount,
            averageOrderValue,
            jobsPerDay,
            barberPerformance: Object.values(barberStats),
            serviceUsage: Object.values(serviceStats).map((s: any) => ({
                ...s,
                usagePercent: itemCount > 0 ? (s.count / itemCount) * 100 : 0,
                revenueShare: totalRevenue > 0 ? (s.revenue / totalRevenue) * 100 : 0
            })),
            peakHours: hourlyStats,
            busyDays: Object.values(dailyStats)
        };

        return { data: { success: 1, data: reportData } };
    }
}
