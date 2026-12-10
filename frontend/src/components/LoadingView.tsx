import { Loading } from './ui'

interface LoadingViewProps {
  label: string
}

export default function LoadingView({ label }: LoadingViewProps) {
  return (
    <div className="view">
      <Loading label={label} />
    </div>
  )
}
