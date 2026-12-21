import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("privacy-policy");
export const generateMetadata = route.generateMetadata;
export default route.Page;
