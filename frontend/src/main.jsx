import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

function App() {
  const [status, setStatus] = useState('Checking service…');

  useEffect(() => {
    const request = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch('/api/health', { signal: request.signal });
        const health = await response.json();
        setStatus(response.ok && health.status === 'ok' ? 'API and database online' : 'Service unavailable');
      } catch {
        if (!request.signal.aborted) setStatus('Service unavailable');
      }
    }

    checkHealth();
    return () => request.abort();
  }, []);

  return (
    <main>
      <h1>Wiremit Transfers</h1>
      <p role="status">{status}</p>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
