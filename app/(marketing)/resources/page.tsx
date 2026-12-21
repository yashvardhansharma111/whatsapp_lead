import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("resources");
export const generateMetadata = route.generateMetadata;
export default route.Page;
