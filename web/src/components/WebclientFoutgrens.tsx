import { Component, type ReactNode } from 'react'

export default class WebclientFoutgrens extends Component<{ children: ReactNode }, { fout: boolean }> {
  state = { fout: false }

  static getDerivedStateFromError() {
    return { fout: true }
  }

  render() {
    if (!this.state.fout) return this.props.children

    return <main className="container py-5">
      <div className="alert alert-warning" role="alert">
        <h1 className="h5">Deze pagina kon niet worden geladen</h1>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Pagina opnieuw laden
        </button>
      </div>
    </main>
  }
}
