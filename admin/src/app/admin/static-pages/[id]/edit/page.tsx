"use client";

import { useEffect, useState, useRef } from "react";
import {
    Card,
    CardContent,
    Typography,
    TextField,
    Button,
    FormControlLabel,
    Switch,
    Grid,
    Box,
} from "@mui/material";
import { useParams, useRouter } from "next/navigation";
import { useApiClient } from "@/hooks/useApiClient";
import { toast } from "react-toastify";
import Link from "next/link";
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';

// Dynamically import ReactQuill to avoid SSR issues
import dynamic from 'next/dynamic';
const ReactQuillDynamic = dynamic(() => import('react-quill'), { ssr: false });

const EditStaticPage = () => {
    const { id } = useParams();
    const router = useRouter();
    const { api } = useApiClient();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [formData, setFormData] = useState({
        title: "",
        content: "",
        isActive: true,
        email: "",
        phoneNumber: "",
        location: "",
        imageUrl: "",
        file: null as File | null,
        slug: ""
    });

    useEffect(() => {
        const fetchPage = async () => {
            try {
                const response = await api.get(`/get-static-page/${id}`);
                if (response.status === 200) {
                    const page = response.data.data;
                    setFormData({
                        title: page.title || "",
                        content: page.content || "",
                        isActive: page.isActive,
                        email: page.email || "",
                        phoneNumber: page.phoneNumber || "",
                        location: page.location || "",
                        imageUrl: page.imageUrl || "",
                        file: null,
                        slug: page.slug || ""
                    });
                }
            } catch (error) {
                console.error("Error fetching page:", error);
                toast.error("Failed to fetch page details");
                router.push("/admin/static-pages");
            } finally {
                setLoading(false);
            }
        };

        if (id) {
            fetchPage();
        }
    }, [id, api, router]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value, checked, type } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const handleContentChange = (content: string) => {
        setFormData((prev) => ({ ...prev, content }));
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setFormData((prev) => ({
                ...prev,
                file: file,
                imageUrl: URL.createObjectURL(file), // Preview
            }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);

        try {
            const data = new FormData();
            data.append("title", formData.title);
            data.append("content", formData.content);
            data.append("isActive", String(formData.isActive));

            // Only append contact info if it's the Support page or if user filled them
            if (formData.email) data.append("email", formData.email);
            if (formData.phoneNumber) data.append("phoneNumber", formData.phoneNumber);
            if (formData.location) data.append("location", formData.location);

            if (formData.file) {
                data.append("imageUrl", formData.file);
            }

            const response = await api.put(`/edit-static-page/${id}`, data, {
                headers: { "Content-Type": "multipart/form-data" },
            });

            if (response.status === 200) {
                toast.success("Page updated successfully");
                router.push("/admin/static-pages");
            }
        } catch (error) {
            console.error("Error updating page:", error);
            toast.error("Failed to update page");
        } finally {
            setSaving(false);
        }
    };

    const modules = {
        toolbar: [
            [{ 'header': [1, 2, 3, false] }],
            ['bold', 'italic', 'underline', 'strike', 'blockquote'],
            [{ 'list': 'ordered' }, { 'list': 'bullet' }],
            ['link', 'image'],
            ['clean']
        ],
    };

    const formats = [
        'header',
        'bold', 'italic', 'underline', 'strike', 'blockquote',
        'list', 'bullet',
        'link', 'image'
    ];

    if (loading) return <Typography>Loading...</Typography>;

    return (
        <Card>
            <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                    <Typography variant="h5">Edit Page: {formData.title}</Typography>
                    <Link href="/admin/static-pages" passHref>
                        <Button variant="outlined">Cancel</Button>
                    </Link>
                </Box>

                <form onSubmit={handleSubmit}>
                    <Grid container spacing={3}>
                        {/* Header Image */}
                        <Grid item xs={12}>
                            <Typography variant="subtitle1" gutterBottom>Header Image</Typography>
                            <div className="flex items-center gap-4">
                                {formData.imageUrl && (
                                    <img
                                        src={formData.imageUrl}
                                        alt="Current Header"
                                        className="h-32 w-auto object-cover rounded border"
                                    />
                                )}
                                <Button
                                    variant="outlined"
                                    component="label"
                                >
                                    Upload New Image
                                    <input
                                        type="file"
                                        hidden
                                        accept="image/*"
                                        ref={fileInputRef}
                                        onChange={handleFileChange}
                                    />
                                </Button>
                            </div>
                        </Grid>

                        {/* Basic Info */}
                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="Page Title"
                                name="title"
                                value={formData.title}
                                onChange={handleChange}
                                required
                            />
                        </Grid>
                        <Grid item xs={12} md={6}>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={formData.isActive}
                                        onChange={handleChange}
                                        name="isActive"
                                        color="primary"
                                    />
                                }
                                label="Active"
                            />
                        </Grid>

                        {/* Support Page Specific Fields */}
                        {/* We show these only for Support page */}
                        {formData.slug === 'support' && (
                            <>
                                <Grid item xs={12}>
                                    <Typography variant="subtitle2" color="textSecondary" className="mb-2">
                                        Contact Information
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    <TextField
                                        fullWidth
                                        label="Email Address"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        helperText="Optional"
                                    />
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    <TextField
                                        fullWidth
                                        label="Phone Number"
                                        name="phoneNumber"
                                        value={formData.phoneNumber}
                                        onChange={handleChange}
                                        helperText="Optional"
                                    />
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    <TextField
                                        fullWidth
                                        label="Location/Address"
                                        name="location"
                                        value={formData.location}
                                        onChange={handleChange}
                                        helperText="Optional"
                                    />
                                </Grid>
                            </>
                        )}

                        {/* Content Editor */}
                        <Grid item xs={12}>
                            <Typography variant="subtitle1" gutterBottom>Content</Typography>
                            <div className="h-96 mb-12">
                                <ReactQuillDynamic
                                    theme="snow"
                                    value={formData.content}
                                    onChange={handleContentChange}
                                    modules={modules}
                                    formats={formats}
                                    className="h-80"
                                />
                            </div>
                        </Grid>

                        <Grid item xs={12}>
                            <Button
                                type="submit"
                                variant="contained"
                                color="primary"
                                size="large"
                                disabled={saving}
                            >
                                {saving ? "Saving..." : "Save Changes"}
                            </Button>
                        </Grid>
                    </Grid>
                </form>
            </CardContent>
        </Card>
    );
};

export default EditStaticPage;
