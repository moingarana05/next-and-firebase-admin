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
    Accordion,
    AccordionSummary,
    AccordionDetails,
    TableSortLabel,
    IconButton
} from '@mui/material'
import { serviceAPI } from '@/services/serviceAPI'
import Notification from '@/app/admin/notification'

const ServiceListPage = () => {
    const [categories, setCategories] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const router = useRouter()
    const [notification, setNotification] = useState({ open: false, message: '' })
    const [sortConfig, setSortConfig] = useState({ key: '', direction: 'asc' })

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
        if (confirm('Are you sure you want to delete this service?')) {
            try {
                await serviceAPI.delete(id)
                setNotification({ open: true, message: 'Service deleted successfully' })
                fetchCategories()
            } catch (error) {
                console.error(error)
                setNotification({ open: true, message: 'Failed to delete service' })
            }
        }
    }

    const handleSort = (key: string) => {
        const direction = sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc'
        setSortConfig({ key, direction })
    }

    return (
        <Box>
            <Stack direction='row' justifyContent='space-between' alignItems='center' mb={4}>
                <Typography variant='h4'>Services</Typography>
                <Button variant='contained' onClick={() => router.push('/admin/services/add')}>
                    Add Service
                </Button>
            </Stack>

            {loading ? (
                <Typography>Loading...</Typography>
            ) : categories.length === 0 ? (
                <Typography>No categories found</Typography>
            ) : (
                categories.map((category) => (
                    <Accordion key={category.id} defaultExpanded>
                        <AccordionSummary expandIcon={<i className="ri-arrow-down-s-line" />}>
                            <Typography variant='h6' sx={{ fontWeight: 'bold' }}>{category.name}</Typography>
                        </AccordionSummary>
                        <AccordionDetails>
                            <TableContainer component={Paper} variant="outlined">
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell width="35%" sortDirection={sortConfig?.key === 'name' ? sortConfig.direction : false} onClick={() => handleSort('name')} >
                                                <TableSortLabel active={sortConfig?.key === 'name'} direction={sortConfig?.key === 'name' ? sortConfig.direction : 'asc'} >
                                                    Name
                                                </TableSortLabel>
                                            </TableCell>
                                            <TableCell width="15%">Price</TableCell>
                                            <TableCell width="15%">Duration (min)</TableCell>
                                            <TableCell width="20%">Created At</TableCell>
                                            <TableCell width="15%">Actions</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {category.services && category.services.length > 0 ? (
                                            category.services.sort((a, b) => {
                                                if (sortConfig?.key === 'name') {
                                                    return sortConfig.direction === 'asc' ?
                                                        a.name.localeCompare(b.name) :
                                                        b.name.localeCompare(a.name)
                                                }
                                                return 0
                                            }).map((service: any) => (
                                                <TableRow key={service.id}>
                                                    <TableCell>{service.name}</TableCell>
                                                    <TableCell>${service.price}</TableCell>
                                                    <TableCell>{service.duration}</TableCell>
                                                    <TableCell>{new Date(service.createdAt).toLocaleString()}</TableCell>
                                                    <TableCell>
                                                        <Stack direction='row' spacing={2}>
                                                            <Button variant='outlined' color='primary' size='small' onClick={() => router.push(`/admin/services/${service.id}/edit`)}>
                                                                Edit
                                                            </Button>
                                                            <Button variant='outlined' color='error' size='small' onClick={() => handleDelete(service.id)}>
                                                                Delete
                                                            </Button>
                                                        </Stack>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={4} align='center'>No services in this category</TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </AccordionDetails>
                    </Accordion>
                ))
            )}

            <Notification
                open={notification.open}
                onClose={() => setNotification({ ...notification, open: false })}
                message={notification.message}
            />
        </Box>
    )
}

export default ServiceListPage
