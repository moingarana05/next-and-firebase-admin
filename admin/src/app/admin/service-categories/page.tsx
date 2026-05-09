'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
    Box,
    Button,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
    TableSortLabel,
    IconButton
} from '@mui/material'
import { serviceAPI } from '@/services/serviceAPI'
import Notification from '@/app/admin/notification'

const CategoryListPage = () => {
    const [categories, setCategories] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const router = useRouter()
    const [notification, setNotification] = useState({ open: false, message: '' })
    const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null)


    const fetchCategories = async () => {
        try {
            const res = await serviceAPI.getCategories()
            if (res.data.success) {
                setCategories(res.data.data)
            }
        } catch (error) {
            console.error(error)
            setNotification({ open: true, message: 'Failed to fetch categories' })
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchCategories()
    }, [])

    const handleDelete = async (id: string) => {
        if (confirm('Are you sure you want to delete this category? All services within it will be unassigned.')) {
            try {
                await serviceAPI.deleteCategory(id)
                setNotification({ open: true, message: 'Category deleted successfully' })
                fetchCategories()
            } catch (error) {
                console.error(error)
                setNotification({ open: true, message: 'Failed to delete category' })
            }
        }
    }

    const handleSort = (key: string) => {
        const isAsc = sortConfig?.key === key && sortConfig.direction === 'asc'
        setSortConfig({ key, direction: isAsc ? 'desc' : 'asc' })
    }

    return (
        <Box>
            <Stack direction='row' justifyContent='space-between' alignItems='center' mb={4}>
                <Typography variant='h4'>Service Categories</Typography>

                <Button variant='contained' onClick={() => router.push('/admin/service-categories/add')}>
                    Add Category
                </Button>
            </Stack>

            <Paper>
                <TableContainer>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell sortDirection={sortConfig?.key === 'name' ? sortConfig.direction : false} onClick={() => handleSort('name')} >
                                    <TableSortLabel active={sortConfig?.key === 'name'} direction={sortConfig?.key === 'name' ? sortConfig.direction : 'asc'} >
                                        Name
                                    </TableSortLabel>
                                </TableCell>
                                <TableCell>Services Count</TableCell>
                                <TableCell>Created At</TableCell>
                                <TableCell>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={3} align='center'>Loading...</TableCell>
                                </TableRow>
                            ) : categories.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={3} align='center'>No categories found</TableCell>
                                </TableRow>
                            ) : (
                                categories.sort((a, b) => {
                                    if (sortConfig?.key === 'name') {
                                        return sortConfig.direction === 'asc' ?
                                            a.name.localeCompare(b.name) :
                                            b.name.localeCompare(a.name)
                                    }
                                    return 0
                                }).map((category) => (
                                    <TableRow key={category.id}>
                                        <TableCell>{category.name}</TableCell>
                                        <TableCell>{category.services?.length || 0}</TableCell>
                                        <TableCell>{category.createdAt}</TableCell>
                                        <TableCell>
                                            <Stack direction='row' spacing={2}>
                                                <Button size='small' variant='outlined' color='primary' onClick={() => router.push(`/admin/service-categories/${category.id}/edit`)}>
                                                    Edit
                                                </Button>
                                                <Button size='small' variant='outlined' color='error' onClick={() => handleDelete(category.id)}>
                                                    Delete
                                                </Button>
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Paper>
            <Notification
                open={notification.open}
                onClose={() => setNotification({ ...notification, open: false })}
                message={notification.message}
            />
        </Box>
    )
}

export default CategoryListPage
