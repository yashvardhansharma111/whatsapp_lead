import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("terms");
export const generateMetadata = route.generateMetadata;
export default route.Page;
