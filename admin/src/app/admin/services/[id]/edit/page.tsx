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

const EditServicePage = ({ params }: { params: { id: string } }) => {
    const [name, setName] = useState('')
    const [price, setPrice] = useState('')
    const [duration, setDuration] = useState('')
    const [categoryId, setCategoryId] = useState('')
    const [categories, setCategories] = useState<any[]>([])
    const [existingImageUrl, setExistingImageUrl] = useState<string>('')
    const [image, setImage] = useState<File | null>(null)
    const [imagePreview, setImagePreview] = useState<string>('')
    const [loading, setLoading] = useState(true)
    const [notification, setNotification] = useState({ open: false, message: '' })
    const router = useRouter()

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [serviceRes, categoryRes] = await Promise.all([
                    serviceAPI.getById(params.id),
                    serviceAPI.getCategories()
                ])

                if (categoryRes.data.success) {
                    setCategories(categoryRes.data.data)
                }

                if (serviceRes.data.success) {
                    const data = serviceRes.data.data
                    setName(data.name)
                    setPrice(data.price)
                    setDuration(data.duration)
                    if (data.categoryId) {
                        setCategoryId(data.categoryId)
                    }
                    if (data.imageUrl) {
                        setExistingImageUrl(data.imageUrl)
                    }
                }
            } catch (error) {
                console.error(error)
                setNotification({ open: true, message: 'Failed to fetch details' })
            } finally {
                setLoading(false)
            }
        }
        fetchData()
    }, [params.id])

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
            let imageUrl = existingImageUrl

            // Upload new image to Firebase Storage if selected
            if (image) {
                const imageRef = ref(storage, `services/${Date.now()}_${image.name}`)
                await uploadBytes(imageRef, image)
                imageUrl = await getDownloadURL(imageRef)
            }

            await serviceAPI.update(params.id, {
                name,
                price,
                duration,
                categoryId: categoryId || null,
                imageUrl: imageUrl || null
            })
            setNotification({ open: true, message: 'Service updated successfully' })
            setTimeout(() => router.push('/admin/services'), 1000)
        } catch (error) {
            console.error(error)
            setNotification({ open: true, message: 'Failed to update service' })
        } finally {
            setLoading(false)
        }
    }

    if (loading) return <Typography>Loading...</Typography>

    return (
        <Box>
            <Card>
                <CardContent>
                    <Typography variant='h4' mb={4}>Edit Service</Typography>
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
                                    {existingImageUrl ? 'Change Service Image' : 'Upload Service Image'}
                                    <input
                                        type="file"
                                        hidden
                                        accept="image/*"
                                        onChange={handleImageChange}
                                    />
                                </Button>
                                {(imagePreview || existingImageUrl) && (
                                    <Box mt={2} textAlign="center">
                                        <img
                                            src={imagePreview || existingImageUrl}
                                            alt="Service preview"
                                            style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '8px' }}
                                        />
                                    </Box>
                                )}
                            </Grid>
                            <Grid item xs={12}>
                                <Stack direction='row' spacing={2}>
                                    <Button variant='contained' type='submit' disabled={loading}>
                                        {loading ? 'Updating...' : 'Update Service'}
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

export default EditServicePage
