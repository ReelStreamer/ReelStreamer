import { vertaalTaal } from '@/taal'
import type { ChildrenType } from '@/types'
import clsx from 'clsx'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useToggle } from 'usehooks-ts'
import { Collapse, Modal, ModalBody, ModalFooter, ModalHeader, OverlayTrigger, Tooltip } from 'react-bootstrap'
import { basePath } from '@/helpers'
import { leesKoekje, zetKoekje } from '@/helpers/koekje'
import { eigenNaam } from '@/helpers/volgorde'
import { registreerPaneel } from '@/components/paneelVolgorde'
import { useWeergave } from '@/views/spots/filterState/useWeergave'

type componentCardProps = {
  panelLocked?: boolean
  title: ReactNode
  containerClass?: string
  toolbar?: ReactNode
  toolbox?: boolean
  isRefreshable?: boolean
  zonderSluiten?: boolean
  onthoud?: string // eigen naam voor het cookie met ingeklapt/uitgeklapt; anders volgt die uit het scherm en de titel
} & ChildrenType

const ComponentCard = ({ children, panelLocked, title, containerClass, toolbar, toolbox, isRefreshable, zonderSluiten, onthoud }: componentCardProps) => {
  const paneel = useRef<HTMLDivElement>(null)
  const weergave = useWeergave()
  const [isCollapsed, setIsCollapsed] = useState(() => Boolean(onthoud) && leesKoekje(onthoud!) === 'dicht')
  const naam = useRef(onthoud)
  const [isVisible, setIsVisible] = useState(true)
  const [showModal, modalToggle] = useToggle(false)
  const [fullShow, fullToggle] = useToggle(false)
  const [isRefreshing, refreshToggle] = useToggle(false)
  const handleClose = () => {
    setIsVisible(false)
  }
  const handleToggle = () => {
    setIsCollapsed(!isCollapsed)
    if (naam.current) zetKoekje(naam.current, isCollapsed ? 'open' : 'dicht')
  }

  const handleRefresh = () => {
    refreshToggle()
    setTimeout(() => {
      refreshToggle()
    }, 2000)
  }

  // Zonder eigen naam: scherm (zonder id's) en de vaste tekst van de titel, dus zonder aantallen of bijschrift.
  useLayoutEffect(() => {
    if (onthoud) { naam.current = onthoud; return }
    const kop = (paneel.current?.querySelector('.panel-hdr h2') ?? paneel.current?.querySelector('.panel-hdr'))?.firstChild?.textContent?.trim()
    if (!kop) return
    const [pad, vraag] = window.location.hash.split('?')
    naam.current = eigenNaam(`dicht:${pad.split('/')[1] ?? ''}:${new URLSearchParams(vraag).get('tab') ?? ''}:${kop}`, '')
    if (leesKoekje(naam.current) === 'dicht') setIsCollapsed(true)
  }, [onthoud])

  useEffect(() => paneel.current ? registreerPaneel(paneel.current) : undefined, [isVisible, onthoud])

  if (!isVisible) return null
  return (
    <div
      ref={paneel}
      className={clsx(`panel panel-icon ${fullShow && 'panel-fullscreen'} `, { 'panel-locked': panelLocked }, { 'panel-refreshing': isRefreshing })}>
      <div className="panel-hdr">
        {title}

        {isRefreshable && (
          <div className="panel-toolbar">
            <button
              type="button"
              className="btn btn-xs btn-outline-default waves-effect waves-themed"
              data-action="panel-refresh"
              data-refresh-duration="2000"
              data-refresh-callback="loadRandomGraph"
              onClick={handleRefresh}>
              {vertaalTaal('auto.refresh_0815aad4')}
            </button>
          </div>
        )}

        {toolbox && (
          <div className="panel-toolbar">
            {weergave.toonPaneelMinimaliseren !== false && <OverlayTrigger overlay={<Tooltip>{zonderSluiten ? vertaalTaal('auto.in_of_uitklappen_324e0f69') : vertaalTaal('auto.toggle_6cf1ba25')}</Tooltip>}>
              <button type="button" onClick={handleToggle} className="btn btn-panel" data-action="panel-collapse">
                <svg className="sa-icon">
                  {isCollapsed ? (
                    <use className="panel-expand-icon d-block" href={`${basePath}/icons/sprite.svg#plus-circle`} />
                  ) : (
                    <use className="panel-collapsed-icon" href={`${basePath}/icons/sprite.svg#minus-circle`} />
                  )}
                </svg>
              </button>
            </OverlayTrigger>}

            {weergave.toonPaneelVolledigScherm === true && <OverlayTrigger overlay={<Tooltip>{zonderSluiten ? vertaalTaal('auto.volledig_scherm_672016d1') : vertaalTaal('auto.fullscreen_3d2aca78')}</Tooltip>}>
              <button type="button" onClick={fullToggle} className="btn btn-panel" data-action="panel-fullscreen">
                <svg className="sa-icon">
                  <use href={`${basePath}/icons/sprite.svg#stop-circle`} />
                </svg>
              </button>
            </OverlayTrigger>}
            {!zonderSluiten && <OverlayTrigger overlay={<Tooltip>{vertaalTaal('auto.close_cd86acc3')}</Tooltip>}>
              <button type="button" onClick={modalToggle} className="btn btn-panel" data-action="panel-close">
                <svg className="sa-icon">
                  <use href={`${basePath}/icons/sprite.svg#x-circle`} />
                </svg>
              </button>
            </OverlayTrigger>}
          </div>
        )}
        {toolbar && <div className="panel-toolbar">{toolbar}</div>}
      </div>
      <Collapse in={!isCollapsed}>
        <div className={clsx('panel-container', containerClass)}>{children}</div>
      </Collapse>

      <Modal
        show={showModal}
        contentClassName={'bg-dark bg-opacity-50 shadow-5 translucent-dark'}
        centered
        onHide={modalToggle}
        className="bg-dark bg-opacity-50 shadow-5 translucent-dark"
        id="panelDeleteModal"
        tabIndex={-1}
        aria-hidden="true">
        <ModalHeader className="border-bottom-0">
          <h4 className="modal-title text-white d-flex align-items-center">{vertaalTaal('auto.delete_panel_e7a57d59')}</h4>
          <button type="button" className="btn btn-system btn-system-light ms-auto" data-bs-dismiss="modal" aria-label={vertaalTaal('auto.close_cd86acc3')}>
            <svg className="sa-icon sa-icon-2x">
              <use href={`${basePath}/icons/sprite.svg#x`} />
            </svg>
          </button>
        </ModalHeader>
        <ModalBody>
          <div className="alert alert-danger bg-danger border-danger text-white border-opacity-50 bg-opacity-10 mb-0">
            {vertaalTaal('auto.are_you_sure_you_want_to_delete_this_panel_5f5ffbd1')}
          </div>
        </ModalBody>
        <ModalFooter className="border-top-0">
          <button type="button" onClick={modalToggle} className="btn btn-light" data-bs-dismiss="modal">
            {vertaalTaal('auto.no_cancel_b5e59d3c')}
          </button>
          <button type="button" onClick={handleClose} className="btn btn-danger" id="confirmPanelDelete">
            {vertaalTaal('auto.yes_delete_1d21b517')}
          </button>
        </ModalFooter>
      </Modal>
    </div>
  )
}

export default ComponentCard
