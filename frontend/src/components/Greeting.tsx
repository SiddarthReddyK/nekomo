import { getGreeting } from '../lib/greeting'

interface GreetingProps {
  name: string
}

export default function Greeting({ name }: GreetingProps) {
  return (
    <div className="greeting">
      <h2>{getGreeting(name)}</h2>
    </div>
  )
}