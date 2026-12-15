import { vertaalTaal } from '@/taal'
import { appDescription, appTitle, author as appAuthor } from '@/helpers'

type PropsType = {
  title: string
  description?: string
  keywords?: string
  author?: string
}

const PageMeta = ({ title, description = appDescription, keywords, author = appAuthor }: PropsType) => {
  return (
    <>
      <title>{title ? vertaalTaal('auto.title_apptitle_335e6210', { title: title, appTitle: appTitle }) : appTitle}</title>
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords} />
      <meta name="author" content={author} />
    </>
  )
}
export default PageMeta
