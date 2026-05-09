'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
    Box,
    Button,
    Card,
    CardContent,
    Grid,
    TextField,
    Typography,
    Stack,
    FormControl,
    InputLabel,
    Select,
    MenuItem
} from '@mui/material'
import { serviceAPI } from '@/services/serviceAPI'
import Notification from '@/app/admin/notification'
import { storage } from '@/utils/firebase'
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage'

const AddServicePage = () => {
    const [name, setName] = useState('')
    const [price, setPrice] = useState('')
    const [duration, setDuration] = useState('')
    const [categoryId, setCategoryId] = useState('')
    const [categories, setCategories] = useState<any[]>([])
    const [image, setImage] = useState<File | null>(null)
    const [imagePreview, setImagePreview] = useState<string>('')
    const [loading, setLoading] = useState(false)
    const [notification, setNotification] = useState({ open: false, message: '' })
    const router = useRouter()

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const res = await serviceAPI.getCategories()
                if (res.data.success) {
                    setCategories(res.data.data)
                }
            } catch (error) {
                console.error(error)
            }
        }
        fetchCategories()
    }, [])

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            setImage(file)
            const reader = new FileReader()
            reader.onloadend = () => {
                setImagePreview(reader.result as string)
            }
            reader.readAsDataURL(file)
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            let imageUrl = ''

            // Upload image to Firebase Storage if selected
            if (image) {
                const imageRef = ref(storage, `services/${Date.now()}_${image.name}`)
                await uploadBytes(imageRef, image)
                imageUrl = await getDownloadURL(imageRef)
            }

            await serviceAPI.create({
                name,
                price,
                duration,
                categoryId: categoryId || null,
                imageUrl: imageUrl || null
            })
            setNotification({ open: true, message: 'Service created successfully' })
            setTimeout(() => router.push('/admin/services'), 1000)
        } catch (error) {
            console.error(error)
            setNotification({ open: true, message: 'Failed to create service' })
        } finally {
            setLoading(false)
        }
    }

    return (
        <Box>
            <Card>
                <CardContent>
                    <Typography variant='h4' mb={4}>Add Service</Typography>
                    <form onSubmit={handleSubmit}>
                        <Grid container spacing={3}>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label='Service Name'
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    required
                                />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField
                                    fullWidth
                                    label='Price'
                                    type='number'
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    required
                                />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField
                                    fullWidth
                                    label='Duration (minutes)'
                                    type='number'
                                    value={duration}
                                    onChange={(e) => setDuration(e.target.value)}
                                    required
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <FormControl fullWidth>
                                    <InputLabel>Category</InputLabel>
                                    <Select
                                        value={categoryId}
                                        label="Category"
                                        onChange={(e) => setCategoryId(e.target.value)}
                                    >
                                        <MenuItem value="">
                                            <em>None</em>
                                        </MenuItem>
                                        {categories.map((cat) => (
                                            <MenuItem key={cat.id} value={cat.id}>
                                                {cat.name}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12}>
                                <Button
                                    variant="outlined"
                                    component="label"
                                    fullWidth
                                >
                                    Upload Service Image
                                    <input
                                        type="file"
                                        hidden
                                        accept="image/*"
                                        onChange={handleImageChange}
                                    />
                                </Button>
                                {imagePreview && (
                                    <Box mt={2} textAlign="center">
                                        <img
                                            src={imagePreview}
                                            alt="Service preview"
                                            style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '8px' }}
                                        />
                                    </Box>
                                )}
                            </Grid>
                            <Grid item xs={12}>
                                <Stack direction='row' spacing={2}>
                                    <Button variant='contained' type='submit' disabled={loading}>
                                        {loading ? 'Creating...' : 'Create Service'}
                                    </Button>
                                    <Button variant='outlined' onClick={() => router.push('/admin/services')}>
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

export default AddServicePage
