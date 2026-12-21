import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("security");
export const generateMetadata = route.generateMetadata;
export default route.Page;
