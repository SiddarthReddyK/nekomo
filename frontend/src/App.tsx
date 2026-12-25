import { useEffect, useState } from 'react'

function App() {
  const [status, setStatus] = useState('Checking...')

  useEffect(() => {
    fetch('/api/health')
      .then(response => {
        if (!response.ok) {
          throw new Error('API request failed')
        }
        return response.json()
      })
      .then(data => setStatus(data.status))
      .catch(() => setStatus('Offline'))
  }, [])

  return (
    <div>
      <h1>Nekomo</h1>
      <p>API Status: {status}</p>
    </div>
  )
}

export default App