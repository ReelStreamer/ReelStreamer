import { vertaalTaal } from '@/taal'
import { Col, Container, Row } from 'react-bootstrap'
import { Link } from 'react-router'
import BackgroundAnimation from '@/components/BackgroundAnimation'
import PageMeta from '@/components/PageMeta.tsx'

const page = () => {
  return (
    <>
      <PageMeta title={'Error 500'} />
      <section className="hero-section position-relative overflow-hidden">
        <Container style={{ position: 'relative', zIndex: 1 }}>
          <Row className="justify-content-center">
            <Col xs={11} md={8} lg={6} xl={4}>
              <div className="login-card p-4 p-md-6 bg-dark bg-opacity-50 translucent-dark rounded-4 text-center">
                <h1 className="display-1 fw-bold text-white mb-3">5 0 0</h1>
                <h4 className="text-white mb-2">{vertaalTaal('auto.internal_server_error_a4c76df5')}</h4>
                <p className="text-white opacity-50 mb-4">{vertaalTaal('auto.oops_something_went_wrong_on_our_end_please_try_agai_e093cecd')}</p>

                <div className="mb-4">
                  <Link to="/" className="btn btn-primary me-2">
                    {vertaalTaal('auto.back_to_home_69863d42')}
                  </Link>
                  <Link to="/" className="btn btn-warning">
                    {vertaalTaal('auto.report_issue_afe11dd4')}
                  </Link>
                </div>

                <div className="opacity-50 text-white small">{vertaalTaal('auto.we_re_working_to_fix_the_problem_thank_you_for_your__d94c18b6')}</div>
              </div>
            </Col>
          </Row>
        </Container>

        <BackgroundAnimation />
      </section>
    </>
  )
}

export default page
