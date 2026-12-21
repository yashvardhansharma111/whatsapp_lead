import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("about");
export const generateMetadata = route.generateMetadata;
export default route.Page;
