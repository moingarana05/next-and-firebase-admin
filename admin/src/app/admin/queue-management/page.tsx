'use client'

import { useState, useEffect } from 'react'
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
    TextField,
    MenuItem,
    Chip
} from '@mui/material'
import { useApiClient } from '@/hooks/useApiClient'
import Notification from '@/app/admin/notification'
import { orderAPI } from '@/services/orderAPI'

const QueueManagementPage = () => {
    const [queueItems, setQueueItems] = useState<any[]>([])
    const [barbers, setBarbers] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [filters, setFilters] = useState({
        status: '',
        barberId: '',
        startDate: '',
        endDate: ''
    })
    const [notification, setNotification] = useState({ open: false, message: '' })

    const { api, isAuthenticated } = useApiClient()

    const fetchBarbers = async () => {
        try {
            const res = await api.get('/user')
            if (res.data?.data) {
                setBarbers(res.data.data)
            }
        } catch (error) {
            console.error('Error fetching barbers:', error)
        }
    }

    const fetchQueue = async () => {
        try {
            setLoading(true)
            // Filter out empty strings
            const activeFilters = Object.fromEntries(
                Object.entries(filters).filter(([_, v]) => v !== '')
            )
            const res = await orderAPI.adminGetQueue(activeFilters)
            if (res.data?.success) {
                setQueueItems(res.data.data)
            }
        } catch (error) {
            console.error('Error fetching queue:', error)
            setNotification({ open: true, message: 'Failed to fetch queue' })
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (isAuthenticated) {
            fetchBarbers()
            fetchQueue()
        }
    }, [isAuthenticated])

    useEffect(() => {
        if (isAuthenticated) {
            fetchQueue()
        }
    }, [filters])

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'PENDING': return 'warning'
            case 'IN_PROGRESS': return 'info'
            case 'COMPLETED': return 'success'
            case 'CANCELLED': return 'error'
            default: return 'default'
        }
    }

    return (
        <Box>
            <Typography variant='h4' mb={4}>Queue Management</Typography>

            <Paper sx={{ p: 4, mb: 4 }}>
                <Stack direction='row' spacing={2} flexWrap='wrap' useFlexGap>
                    <TextField
                        select
                        label="Status"
                        size="small"
                        sx={{ minWidth: 150 }}
                        value={filters.status}
                        onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                    >
                        <MenuItem value="">All Statuses</MenuItem>
                        <MenuItem value="PENDING">Pending</MenuItem>
                        <MenuItem value="IN_PROGRESS">In Progress</MenuItem>
                        <MenuItem value="COMPLETED">Completed</MenuItem>
                        <MenuItem value="CANCELLED">Cancelled</MenuItem>
                    </TextField>

                    <TextField
                        select
                        label="Barber"
                        size="small"
                        sx={{ minWidth: 200 }}
                        value={filters.barberId}
                        onChange={(e) => setFilters({ ...filters, barberId: e.target.value })}
                    >
                        <MenuItem value="">All Barbers</MenuItem>
                        {barbers.map((barber) => (
                            <MenuItem key={barber.id} value={barber.id}>
                                {barber.username}
                            </MenuItem>
                        ))}
                    </TextField>

                    <TextField
                        type="date"
                        label="Start Date"
                        size="small"
                        sx={{ minWidth: 200 }}
                        InputLabelProps={{ shrink: true }}
                        value={filters.startDate}
                        onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                    />

                    <TextField
                        type="date"
                        label="End Date"
                        size="small"
                        sx={{ minWidth: 200 }}
                        InputLabelProps={{ shrink: true }}
                        value={filters.endDate}
                        onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                    />
                    {(filters.startDate || filters.endDate || filters.barberId || filters.status) && (
                        <Button size='small' variant='outlined' color='error' onClick={() => setFilters({ status: '', barberId: '', startDate: '', endDate: '' })}>
                            Clear Filters <i className='ri-close-line' />
                        </Button>
                    )}
                </Stack>
            </Paper>

            <TableContainer component={Paper}>
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Ticket ID</TableCell>
                            <TableCell>Barber</TableCell>
                            <TableCell>Service</TableCell>
                            <TableCell>Price</TableCell>
                            <TableCell>Duration</TableCell>
                            <TableCell>Status</TableCell>
                            <TableCell>Created At</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {loading ? (
                            <TableRow><TableCell colSpan={7} align='center'>Loading...</TableCell></TableRow>
                        ) : queueItems.length === 0 ? (
                            <TableRow><TableCell colSpan={7} align='center'>No items found</TableCell></TableRow>
                        ) : (
                            queueItems.map((item) => (
                                <TableRow key={item.id}>
                                    <TableCell sx={{ fontWeight: 'bold' }}>{item.order?.ticketId}</TableCell>
                                    <TableCell>{item.barber?.username}</TableCell>
                                    <TableCell>{item.service?.name}</TableCell>
                                    <TableCell>${item.price}</TableCell>
                                    <TableCell>{item.duration} min</TableCell>
                                    <TableCell>
                                        <Chip
                                            label={item.status}
                                            size="small"
                                            color={getStatusColor(item.status) as any}
                                        />
                                    </TableCell>
                                    <TableCell>{new Date(item.createdAt).toLocaleString()}</TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </TableContainer>

            <Notification
                open={notification.open}
                onClose={() => setNotification({ ...notification, open: false })}
                message={notification.message}
            />
        </Box>
    )
}

export default QueueManagementPage
