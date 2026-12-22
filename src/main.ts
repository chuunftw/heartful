import './style.css'
import { writer } from './writer'
import { reader } from './reader'

const root = document.querySelector('main')!
if (location.pathname === '/') writer(root)
else void reader(root)
