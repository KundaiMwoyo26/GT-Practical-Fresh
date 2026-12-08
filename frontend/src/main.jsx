import { createRoot } from 'react-dom/client';
import { IconContext } from '@phosphor-icons/react';
import App from './App.jsx';
import './styles.css';

const iconDefaults = { weight: 'regular', 'aria-hidden': true };

createRoot(document.getElementById('root')).render(
  <IconContext.Provider value={iconDefaults}>
    <App />
  </IconContext.Provider>,
);
