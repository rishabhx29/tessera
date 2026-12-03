import { renderToString } from 'react-dom/server';
import App from './App';
import { structuredData } from './lib/structured-data';

export { structuredData };

export const render = (): string => renderToString(<App />);
