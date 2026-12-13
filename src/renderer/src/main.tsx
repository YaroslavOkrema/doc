import { createRoot } from 'react-dom/client'

import { Dock } from './features/Dock'
import { buttonSize, dividerSpace, panelHeight, panelInset, popupWidth, shadowSpace } from '../../shared/layout'

const sizes = { buttonSize, dividerSpace, panelHeight, panelInset, popupWidth, shadowSpace }
for (const [name, value] of Object.entries(sizes)) {
  document.documentElement.style.setProperty('--' + name, value + 'px')
}

createRoot(document.getElementById('root')!).render(<Dock />)
