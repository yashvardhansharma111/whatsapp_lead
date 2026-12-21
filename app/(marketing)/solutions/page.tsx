import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("solutions");
export const generateMetadata = route.generateMetadata;
export default route.Page;
