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


const AddUserPage = () => {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fileInput, setFileInput] = useState<string>('')
  const [imgSrc, setImgSrc] = useState<string>('/images/avatars/1.png')
  const [profilePicFile, setProfilePicFile] = useState<File | null>(null)

  // New Fields
  const [chairs, setChairs] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([]) // Use categories instead of flat services
  const [selectedChair, setSelectedChair] = useState('')
  const [selectedServices, setSelectedServices] = useState<string[]>([])

  const [loading, setLoading] = useState(false)
  const [isOpenNotification, setIsOpenNotification] = useState(false)
  const [notificationMessage, setNotificationMessage] = useState('')
  const [emailError, setEmailError] = useState('')

  const router = useRouter()
  const { api, isLoading: sessionLoading } = useApiClient()

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [chairRes, categoryRes] = await Promise.all([
          chairAPI.getAll(),
          serviceAPI.getCategories() // Fetch categories with nested services
        ])
        if (chairRes.data.success) setChairs(chairRes.data.data)
        if (categoryRes.data.success) setCategories(categoryRes.data.data)
      } catch (error) {
        console.error('Failed to fetch chairs or services')
      }
    }
    fetchData()
  }, [])

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newEmail = e.target.value
    setEmail(newEmail)

    if (!newEmail) {
      setEmailError('Email is required')
    } else if (!validateEmail(newEmail)) {
      setEmailError('Please enter a valid email address')
    } else {
      setEmailError('')
    }
  }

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
    setImgSrc('/images/avatars/1.png')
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
    setEmailError('')

    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address')
      setLoading(false)
      return
    }

    if (password !== confirmPassword) {
      setNotificationMessage('Passwords do not match')
      setIsOpenNotification(true)
      setLoading(false)
      return
    }

    if (password.length < 8) {
      setNotificationMessage('Password must be at least 8 characters long')
      setIsOpenNotification(true)
      setLoading(false)
      return
    }

    try {
      let uploadedProfilePicUrl = ''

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
        username: username.toLowerCase(),
        email: email.toLowerCase(),
        password,
        chairId: selectedChair || null,
        serviceIds: selectedServices
      }

      if (uploadedProfilePicUrl) {
        userData.profilePic = uploadedProfilePicUrl
      }

      const response = await api.post('/user', userData)

      if (response.status === 201 || response.status === 200) {
        setNotificationMessage('Barber created successfully!')
        setIsOpenNotification(true)
        setTimeout(() => router.push('/admin/user'), 1000)
      } else {
        setNotificationMessage(response.data?.message || 'Error creating user')
        setIsOpenNotification(true)
      }
    } catch (error: any) {
      console.error('Error creating user:', error)
      if (error.response?.data?.error?.includes('Unique constraint failed')) {
        if (error.response.data.error.includes('Users_email_key')) {
          setEmailError('This email is already registered')
        } else if (error.response.data.error.includes('Users_username_key')) {
          setNotificationMessage('This username is already taken')
          setIsOpenNotification(true)
        }
      } else {
        setNotificationMessage(error.response?.data?.message || 'Error creating user')
        setIsOpenNotification(true)
      }
    } finally {
      setLoading(false)
    }
  }

  if (sessionLoading) {
    return <Typography>Loading...</Typography>
  }

  return (
    <Box>
      <Card>
        <CardContent>
          <Typography variant='h4' sx={{ mb: 4 }}>
            Add Barber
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
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  required
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label='Email'
                  type='email'
                  value={email}
                  onChange={handleEmailChange}
                  required
                  error={!!emailError}
                  helperText={emailError}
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


              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label='Password'
                  type='password'
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label='Confirm Password'
                  type='password'
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </Grid>

              <Grid item xs={12}>
                <Stack direction='row' spacing={2}>
                  <Button
                    variant='contained'
                    type='submit'
                    disabled={loading || !!emailError || password.length < 8 || password !== confirmPassword || !username || !email}
                  >
                    {loading ? 'Creating...' : 'Add Barber'}
                  </Button>
                  <Button
                    variant='outlined'
                    onClick={() => router.push('/admin/user')}
                  >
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

export default AddUserPage