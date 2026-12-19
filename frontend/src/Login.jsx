
import { useState } from 'react'
import './Login.css'

function Login({ onBack, onLogin }) {
  const [role, setRole] = useState('student')
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    setMessage('')
    setLoading(true)

    const endpoint =
      mode === 'register'
        ? 'register'
        : 'login'

    const requestData =
      mode === 'register'
        ? { name, email, password }
        : { email, password, role }

    try {
      const response = await fetch(
        `http://localhost:5000/api/${endpoint}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestData)
        }
      )

      const data = await response.json()

      if (!response.ok) {
        setMessage(data.message || 'Something went wrong')
        return
      }

      if (mode === 'register') {
        setMessage('Registration successful! Please login.')

        setMode('login')
        setName('')
        setPassword('')
      } else {
        localStorage.setItem('token', data.token)
        localStorage.setItem('user', JSON.stringify(data.user))

        setMessage('Login successful!')

        if (onLogin) {
          onLogin(data.user)
        } else {
          alert(`Welcome ${data.user.name}!`)
        }
      }

    } catch (error) {
      setMessage('Cannot connect to server. Please check your backend.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">

      <button className="back-btn" onClick={onBack}>
        ← Back to Home
      </button>

      <div className="login-card">

        <h1>StaySmart.</h1>

        <p className="login-subtitle">
          Welcome! Find your perfect hostel stay.
        </p>

        <h2>Select Your Account</h2>

        <div className="role-buttons">

          <button
            className={role === 'student' ? 'active' : ''}
            type="button"
            onClick={() => {
              setRole('student')
              setMode('login')
              setMessage('')
            }}
          >
            🎓 Student
          </button>

          <button
            className={role === 'admin' ? 'active' : ''}
            type="button"
            onClick={() => {
              setRole('admin')
              setMode('login')
              setMessage('')
            }}
          >
            🏢 Admin
          </button>

        </div>

        <h2>
          {role === 'student'
            ? mode === 'login'
              ? 'Student Login'
              : 'Student Registration'
            : 'Admin Login'}
        </h2>

        <form onSubmit={handleSubmit}>

          {role === 'student' && mode === 'register' && (
            <>
              <label>Full Name</label>

              <input
                type="text"
                placeholder="Enter your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </>
          )}

          <label>Email Address</label>

          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Password</label>

          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength="6"
          />

          <button
            className="submit-btn"
            type="submit"
            disabled={loading}
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Login'
                : 'Create Account'}
          </button>

        </form>

        {message && (
          <p className="login-message">
            {message}
          </p>
        )}

        {role === 'student' && (
          <p className="switch-text">

            {mode === 'login'
              ? "Don't have an account?"
              : 'Already have an account?'}

            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login')
                setMessage('')
              }}
            >
              {mode === 'login' ? ' Register' : ' Login'}
            </button>

          </p>
        )}

        {role === 'admin' && (
          <p className="admin-note">
            Admin accounts are created by the system administrator.
          </p>
        )}

      </div>
    </div>
  )
}

export default Login
