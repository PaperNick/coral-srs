import { SessionColumn } from './study'
import { Loading } from './ui'

interface LoadingViewProps {
  label: string
}

export default function LoadingView({ label }: LoadingViewProps) {
  return (
    <SessionColumn>
      <Loading label={label} />
    </SessionColumn>
  )
}
