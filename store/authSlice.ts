import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import axios from 'axios'

const API_BASE_URL = process.env.NEXT_PUBLIC_BASE_API

interface User {
  id: number
  username: string
  name?: string
  surname?: string
  role: 'ADMIN' | 'TEACHER' | 'STUDENT'
}

interface AuthState {
  user: User | null
  token: string | null
  loading: boolean
  error: string | null
}

const getInitialState = (): AuthState => {
  if (typeof window === 'undefined') return { user: null, token: null, loading: false, error: null }
  const token = localStorage.getItem('token')
  const userStr = localStorage.getItem('user')
  return {
    user: userStr ? JSON.parse(userStr) : null,
    token,
    loading: false,
    error: null,
  }
}

export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials: { username: string; password: string }, { rejectWithValue }) => {
    try {
      const res = await axios.post(`${API_BASE_URL}/auth/login`, credentials)
      const { token, user } = res.data
      localStorage.setItem('token', token)
      localStorage.setItem('user', JSON.stringify(user))
      return { token, user }
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || "Login yoki parol noto'g'ri")
    }
  }
)

const authSlice = createSlice({
  name: 'auth',
  initialState: getInitialState(),
  reducers: {
    logout(state) {
      state.user = null
      state.token = null
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    },
    clearError(state) {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => { state.loading = true; state.error = null })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false
        state.user = action.payload.user
        state.token = action.payload.token
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload as string
      })
  },
})

export const { logout, clearError } = authSlice.actions
export default authSlice.reducer
