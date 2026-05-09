'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    Box,
    Button,
    Card,
    CardContent,
    Grid,
    TextField,
    Typography,
    Stack
} from '@mui/material'
import { serviceAPI } from '@/services/serviceAPI'
import Notification from '@/app/admin/notification'

const AddCategoryPage = () => {
    const [name, setName] = useState('')
    const [loading, setLoading] = useState(false)
    const [notification, setNotification] = useState({ open: false, message: '' })
    const router = useRouter()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            await serviceAPI.createCategory(name)
            setNotification({ open: true, message: 'Category created successfully' })
            setTimeout(() => router.push('/admin/service-categories'), 1000)
        } catch (error) {
            console.error(error)
            setNotification({ open: true, message: 'Failed to create category' })
        } finally {
            setLoading(false)
        }
    }

    return (
        <Box>
            <Card>
                <CardContent>
                    <Typography variant='h4' mb={4}>Add Service Category</Typography>
                    <form onSubmit={handleSubmit}>
                        <Grid container spacing={3}>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label='Category Name'
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    required
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <Stack direction='row' spacing={2}>
                                    <Button variant='contained' type='submit' disabled={loading}>
                                        {loading ? 'Creating...' : 'Create Category'}
                                    </Button>
                                    <Button variant='outlined' onClick={() => router.push('/admin/service-categories')}>
                                        Cancel
                                    </Button>
                                </Stack>
                            </Grid>
                        </Grid>
                    </form>
                </CardContent>
            </Card>
            <Notification
                open={notification.open}
                onClose={() => setNotification({ ...notification, open: false })}
                message={notification.message}
            />
        </Box>
    )
}

export default AddCategoryPage
