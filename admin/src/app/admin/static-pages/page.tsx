"use client";

import { useState, useEffect } from "react";
import {
    Card,
    CardContent,
    Typography,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Button,
    Chip,
    IconButton,
} from "@mui/material";
import Link from "next/link";
import { useApiClient } from "@/hooks/useApiClient";

import { toast } from "react-toastify";

interface StaticPage {
    id: string;
    slug: string;
    title: string;
    isActive: boolean;
    updatedAt: string;
}

const StaticPageList = () => {
    const [pages, setPages] = useState<StaticPage[]>([]);
    const [loading, setLoading] = useState(true);
    const { api } = useApiClient();

    const fetchPages = async () => {
        try {
            const response = await api.get("/static-pages");
            if (response.status === 200) {
                setPages(response.data.data.pages);
            }
        } catch (error) {
            console.error("Error fetching static pages:", error);
            toast.error("Failed to fetch static pages");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPages();
    }, []);

    if (loading) {
        return <Typography>Loading...</Typography>;
    }

    return (
        <Card>
            <CardContent>
                <div className="flex justify-between items-center mb-4">
                    <Typography variant="h5" component="div">
                        Static Pages Management
                    </Typography>
                </div>

                <TableContainer component={Paper}>
                    <Table sx={{ minWidth: 650 }} aria-label="static pages table">
                        <TableHead>
                            <TableRow>
                                <TableCell>Title</TableCell>
                                <TableCell>Slug</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell>Last Updated</TableCell>
                                <TableCell>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {pages.map((page) => (
                                <TableRow
                                    key={page.id}
                                    sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                                >
                                    <TableCell component="th" scope="row">
                                        {page.title}
                                    </TableCell>
                                    <TableCell>{page.slug}</TableCell>
                                    <TableCell>
                                        <Chip
                                            label={page.isActive ? "Active" : "Inactive"}
                                            color={page.isActive ? "success" : "default"}
                                            size="small"
                                        />
                                    </TableCell>
                                    <TableCell>
                                        {new Date(page.updatedAt).toLocaleDateString()}
                                    </TableCell>
                                    <TableCell>
                                        <Link href={`/admin/static-pages/${page.id}/edit`} passHref>
                                            <Button variant="contained" size="small" startIcon={<i className="ri-edit-line"></i>}>
                                                Edit
                                            </Button>
                                        </Link>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {pages.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={5} align="center">
                                        No static pages found
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </CardContent>
        </Card>
    );
};

export default StaticPageList;
