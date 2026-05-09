'use client'

// React Imports
import { useState } from 'react'
import type { FormEvent } from 'react'

// Next Imports
import Link from 'next/link'
import { useRouter } from 'next/navigation'

// Next Auth
import { signIn } from 'next-auth/react'

// MUI Imports
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import { LoadingButton } from '@mui/lab'

// Type Imports
import type { Mode } from '@core/types'

// Component Imports
import Logo from '@components/layout/shared/Logo'
import Illustrations from '@components/Illustrations'

// Config Imports
import themeConfig from '@configs/themeConfig'

// Hook Imports
import { useImageVariant } from '@core/hooks/useImageVariant'

// Enum Imports
import { Role } from '@/@core/enums'

const Login = ({ mode, role }: { mode: Mode; role: Role }) => {
  // States
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loadingButton, setLoadingButton] = useState(false)
  const [isPasswordShown, setIsPasswordShown] = useState(false)
  const [error, setError] = useState('')

  // Vars
  const darkImg = '/images/pages/auth-v1-mask-dark.png'
  const lightImg = '/images/pages/auth-v1-mask-light.png'

  // Hooks
  const router = useRouter()
  const authBackground = useImageVariant(mode, lightImg, darkImg)

  const handleClickShowPassword = () => setIsPasswordShown(show => !show)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setLoadingButton(true)

    try {
      const credentials: any = {
        password,
        role: role === Role.ADMIN ? "ADMIN" : "DEFAULT",
        redirect: false
      }

      // Detect if input is email or username (for both admin and non-admin)
      const isEmail = username.includes('@')

      if (role === Role.ADMIN) {
        // For admin, allow both username and email
        if (isEmail) {
          credentials.email = username
        } else {
          credentials.username = username
        }
      } else {
        credentials.email = username // For non-admin, the field can be used as email
      }

      const user = await signIn('credentials', credentials)


      if (user?.ok) {
        if (role === Role.ADMIN) {
          router.push('/admin')
        } else if (role === Role.USER) {
          router.push('/patient')
        }
      } else {
        setError(role === Role.ADMIN ? 'Invalid username/email or password.' : 'Invalid email or password.')
        setLoadingButton(false)
      }
    } catch (error: any) {
      setLoadingButton(false)

      switch (error.type) {
        case 'CredentialsSignin':
          setError('Invalid credentials.')
          break
        default:
          setError('Something went wrong.')
      }
    }
  }

  return (
    <div className='flex flex-col justify-center items-center min-bs-[100dvh] relative p-6'>
      <Card className='flex flex-col sm:is-[450px]'>
        <CardContent className='p-6 sm:!p-12'>
          <Link href='/' className='flex justify-center items-center mbe-6'>
            <Logo />
          </Link>
          <div className='flex flex-col gap-5'>
            <div>
              <Typography variant='h4'>{`Welcome to ${themeConfig.templateName}!👋🏻`}</Typography>
              <Typography className='mbs-1'>Please sign-in to your account</Typography>
            </div>
            <form noValidate autoComplete='off' onSubmit={handleSubmit} className='flex flex-col gap-5'>
              <TextField
                autoFocus
                fullWidth
                label={role === Role.ADMIN ? 'Username or Email' : 'Email'}
                value={username}
                onChange={e => setUsername(e.target.value)}
              />
              <TextField
                fullWidth
                label='Password'
                id='outlined-adornment-password'
                type={isPasswordShown ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position='end'>
                      <IconButton
                        size='small'
                        edge='end'
                        onClick={handleClickShowPassword}
                        onMouseDown={e => e.preventDefault()}
                      >
                        <i className={isPasswordShown ? 'ri-eye-off-line' : 'ri-eye-line'} />
                      </IconButton>
                    </InputAdornment>
                  )
                }}
              />
              {error && <Typography color='error'>{error}</Typography>}
              <div className='flex justify-between items-center gap-x-3 gap-y-1 flex-wrap'>
                <FormControlLabel control={<Checkbox />} label='Remember me' />
              </div>
              <LoadingButton
                fullWidth
                sx={{ color: 'white' }}
                loading={loadingButton}
                variant='contained'
                type='submit'
              >
                Log In
              </LoadingButton>
            </form>
          </div>
        </CardContent>
      </Card>
      <Illustrations maskImg={{ src: authBackground }} />
    </div>
  )
}

export default Login
