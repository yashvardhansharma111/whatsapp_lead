import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("cookies");
export const generateMetadata = route.generateMetadata;
export default route.Page;
