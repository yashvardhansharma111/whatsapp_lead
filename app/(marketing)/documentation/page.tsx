import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("documentation");
export const generateMetadata = route.generateMetadata;
export default route.Page;
