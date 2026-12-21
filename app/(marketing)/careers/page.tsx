import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("careers");
export const generateMetadata = route.generateMetadata;
export default route.Page;
