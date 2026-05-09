'use client'

// React Imports
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

// MUI Imports
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  TextField,
  Typography,
  Stack,
  MenuItem,
  Avatar,
  Select,
  FormControl,
  InputLabel,
  Checkbox,
  ListItemText,
  FormControlLabel,
  Switch,
  ListSubheader
} from '@mui/material'

// Component Imports
import { useApiClient } from '@/hooks/useApiClient'
import { serviceAPI } from '@/services/serviceAPI'
import { chairAPI } from '@/services/chairAPI'
import Notification from '@/app/admin/notification'

interface User {
  _id: string;
  id: string;
  username: string;
  email: string;
  createdAt: string;
  profilePic?: string;
  chairId?: string;
  serviceIds?: string[];
}


const EditUserPage = ({ params }: { params: { id: string } }) => {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [isOpenNotification, setIsOpenNotification] = useState(false)
  const [notificationMessage, setNotificationMessage] = useState('')
  const [profilePic, setProfilePic] = useState('')
  const [fileInput, setFileInput] = useState<string>('')
  const [imgSrc, setImgSrc] = useState<string>('')
  const [profilePicFile, setProfilePicFile] = useState<File | null>(null)

  // New Fields
  const [chairs, setChairs] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [selectedChair, setSelectedChair] = useState('')
  const [selectedServices, setSelectedServices] = useState<string[]>([])

  const router = useRouter()
  const { api, isAuthenticated, isLoading: sessionLoading } = useApiClient()

  useEffect(() => {
    const fetchData = async () => {
      if (!isAuthenticated || sessionLoading) return

      try {
        const [userRes, chairRes, categoryRes] = await Promise.all([
          api.get(`/user/${params.id}`),
          chairAPI.getAll(),
          serviceAPI.getCategories()
        ])

        if (chairRes.data.success) setChairs(chairRes.data.data)
        if (categoryRes.data.success) setCategories(categoryRes.data.data)

        if (userRes.data?.data) {
          const user: User = userRes.data.data
          setUsername(user.username || '')
          setEmail(user.email || '')
          setProfilePic(user.profilePic || '')
          setImgSrc(user.profilePic || '')
          setPassword('')

          if (user.chairId) setSelectedChair(user.chairId)
          if (user.serviceIds) setSelectedServices(user.serviceIds)
        }
      } catch (error: any) {
        console.error('Error fetching data:', error)
        setNotificationMessage(error.response?.data?.message || 'Error fetching data')
        setIsOpenNotification(true)
      } finally {
        setInitialLoading(false)
      }
    }

    fetchData()
  }, [params.id, isAuthenticated, sessionLoading, api])


  const handleFileInputChange = (file: React.ChangeEvent<HTMLInputElement>) => {
    const reader = new FileReader()
    const { files } = file.target

    if (files && files.length !== 0) {
      reader.onload = () => setImgSrc(reader.result as string)
      reader.readAsDataURL(files[0])
      setProfilePicFile(files[0])

      if (reader.result !== null) {
        setFileInput(reader.result as string)
      }
    }
  }

  const handleFileInputReset = () => {
    setFileInput('')
    setImgSrc(profilePic || '')
    setProfilePicFile(null)
  }


  // Helper to find service name by ID across categories
  const getServiceName = (id: string) => {
    for (const cat of categories) {
      const service = cat.services?.find((s: any) => s.id === id)
      if (service) return service.name
    }
    return ''
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)

    try {
      let uploadedProfilePicUrl = profilePic

      if (profilePicFile) {
        const formData = new FormData()
        formData.append('file', profilePicFile)
        try {
          const uploadResponse = await api.post('/file-upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          })
          if (uploadResponse.data?.data?.url) {
            uploadedProfilePicUrl = uploadResponse.data.data.url
          }
        } catch (uploadError: any) {
          console.error('Error uploading profile picture:', uploadError)
          setNotificationMessage('Error uploading profile picture')
          setIsOpenNotification(true)
          setLoading(false)
          return
        }
      }

      const userData: any = {
        username,
        email,
        profilePic: uploadedProfilePicUrl || undefined,
        chairId: selectedChair || null,
        serviceIds: selectedServices
      }

      if (password) {
        userData.password = password
      }

      const response = await api.put(`/user/${params.id}`, userData)

      if (response.status === 200) {
        setNotificationMessage('Barber updated successfully!')
        setIsOpenNotification(true)
        setTimeout(() => router.push('/admin/user'), 1000)
      } else {
        setNotificationMessage(response.data?.message || 'Error updating user')
        setIsOpenNotification(true)
      }
    } catch (error: any) {
      console.error('Error updating user:', error)
      setNotificationMessage(error.response?.data?.message || 'Error updating user')
      setIsOpenNotification(true)
    } finally {
      setLoading(false)
    }
  }

  if (initialLoading || sessionLoading) {
    return <Typography>Loading...</Typography>
  }

  return (
    <Box p={4}>
      <Card>
        <CardContent>
          <Typography variant='h4' sx={{ mb: 4 }}>
            Edit Barber
          </Typography>

          <form onSubmit={handleSubmit}>
            <Grid container spacing={4}>
              <Grid item xs={12}>
                <Typography variant='subtitle2' sx={{ mb: 2 }}>
                  Profile Picture
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Avatar src={imgSrc} sx={{ width: 100, height: 100 }} />
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', gap: 2 }}>
                      <Button component='label' variant='contained' size='small'>
                        Upload Photo
                        <input hidden type='file' accept='image/*' onChange={handleFileInputChange} />
                      </Button>
                      <Button variant='outlined' color='error' onClick={handleFileInputReset} size='small'>
                        Reset
                      </Button>
                    </Box>
                  </Box>
                </Box>
              </Grid>

              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label='Username'
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label='Email'
                  type='email'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>Assign Chair</InputLabel>
                  <Select
                    value={selectedChair}
                    label='Assign Chair'
                    onChange={(e) => setSelectedChair(e.target.value)}
                  >
                    <MenuItem value=''>
                      <em>None</em>
                    </MenuItem>
                    {chairs.map((chair) => (
                      <MenuItem key={chair.id} value={chair.id}>{chair.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>Services</InputLabel>
                  <Select
                    multiple
                    value={selectedServices}
                    label='Services'
                    onChange={(e) => {
                      const value = e.target.value
                      setSelectedServices(typeof value === 'string' ? value.split(',') : value)
                    }}
                    renderValue={(selected) => selected.map(id => getServiceName(id)).join(', ')}
                  >
                    {categories.map((category) => [
                      <ListSubheader key={category.id} sx={{ fontWeight: 'bold', color: 'text.primary' }}>
                        {category.name}
                      </ListSubheader>,
                      ...(category.services?.map((service: any) => (
                        <MenuItem key={service.id} value={service.id} sx={{ pl: 4 }}>
                          <Checkbox checked={selectedServices.indexOf(service.id) > -1} />
                          <ListItemText primary={service.name} />
                        </MenuItem>
                      )) || [])
                    ])}
                  </Select>
                </FormControl>
              </Grid>


              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label='New Password (leave blank to keep current)'
                  type='password'
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Grid>

              <Grid item xs={12}>
                <Stack direction='row' spacing={2}>
                  <Button variant='contained' type='submit' disabled={loading}>
                    {loading ? 'Updating...' : 'Update Barber'}
                  </Button>
                  <Button variant='outlined' onClick={() => router.push('/admin/user')}>
                    Cancel
                  </Button>
                </Stack>
              </Grid>
            </Grid>
          </form>
        </CardContent>
      </Card>
      <Notification
        open={isOpenNotification}
        onClose={() => setIsOpenNotification(false)}
        message={notificationMessage}
      />
    </Box>
  )
}

export default EditUserPage