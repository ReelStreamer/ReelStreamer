import { vertaalTaal } from '@/taal'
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
        <h1 className="h5">{vertaalTaal('auto.deze_pagina_kon_niet_worden_geladen_34d0a32a')}</h1>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          {vertaalTaal('auto.pagina_opnieuw_laden_33287b6c')}
        </button>
      </div>
    </main>
  }
}
