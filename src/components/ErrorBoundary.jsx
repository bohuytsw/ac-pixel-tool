import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('AC Pixel Studio crashed', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="fatal-error-page">
          <div className="fatal-error-card">
            <span className="brand-mark">AC</span>
            <h1>Something went wrong</h1>
            <p>Your source image remains on this device. Reload the editor to start a fresh session.</p>
            <button onClick={() => window.location.reload()}>Reload editor</button>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}
