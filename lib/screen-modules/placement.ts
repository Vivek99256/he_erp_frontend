/** Placement (staff screens): legacy menu link -> operation id, and the API paths the browser proxy lets through. */
import { type AllowedRoute } from './allowed';

export const links: Record<string, string> = {
  'placement.dashboard': 'placement.dashboard',
  'placement.companies.index': 'placement.companies',
  'placement.drives.index': 'placement.drives',
  'placement.verification.index': 'placement.verification',
  'placement.resume_reviews.index': 'placement.resumeReviews',
  'placement.training.index': 'placement.training',
  'placement.offers.index': 'placement.offers',
  'placement.requirements.index': 'placement.requirements',
  'placement.notifications.index': 'placement.notifications',
  'placement.settings.index': 'placement.settings',
  'placement.reports.index': 'placement.reports',
  'placement.masters.index': 'placement.masters',
  'placement.seasons.index': 'placement.seasons',
  'placement.templates.index': 'placement.templates',
  'placement.coordinators.index': 'placement.coordinators',
  'placement.policies.index': 'placement.policies',
  'placement.eligibility.index': 'placement.eligibility',
  'placement.announcements.index': 'placement.announcements',
  'placement.outcomes.index': 'placement.outcomes',
};

const configDriven = '(masters|seasons|templates|coordinators|policies|eligibility-templates|announcements|outcomes)';

export const allowed: AllowedRoute[] = [
  { pattern: new RegExp(`^placement\\/${configDriven}$`), methods: ['GET', 'POST'] },
  { pattern: new RegExp(`^placement\\/${configDriven}\\/data$`), methods: ['GET'] },
  { pattern: new RegExp(`^placement\\/${configDriven}\\/\\d+\\/edit$`), methods: ['GET'] },
  { pattern: new RegExp(`^placement\\/${configDriven}\\/\\d+$`), methods: ['PUT', 'DELETE'] },
  { pattern: /^placement\/policies\/\d+\/approve$/, methods: ['POST'] },

  { pattern: /^placement\/companies$/, methods: ['GET', 'POST'] },
  { pattern: /^placement\/companies\/data$/, methods: ['GET'] },
  { pattern: /^placement\/companies\/create$/, methods: ['GET'] },
  { pattern: /^placement\/companies\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^placement\/companies\/\d+\/edit$/, methods: ['GET'] },
  { pattern: /^placement\/companies\/\d+\/(status|feedback|portal-link)$/, methods: ['POST'] },
  { pattern: /^placement\/companies\/\d+\/contacts$/, methods: ['POST'] },
  { pattern: /^placement\/companies\/\d+\/contacts\/\d+$/, methods: ['DELETE'] },
  { pattern: /^placement\/companies\/\d+\/communications$/, methods: ['POST'] },
  { pattern: /^placement\/companies\/\d+\/communications\/\d+\/done$/, methods: ['POST'] },

  { pattern: /^placement\/drives$/, methods: ['GET', 'POST'] },
  { pattern: /^placement\/drives\/data$/, methods: ['GET'] },
  { pattern: /^placement\/drives\/create$/, methods: ['GET'] },
  { pattern: /^placement\/drives\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^placement\/drives\/\d+\/edit$/, methods: ['GET'] },
  { pattern: /^placement\/drives\/\d+\/(status|recompute|portal-link)$/, methods: ['POST'] },
  { pattern: /^placement\/drives\/\d+\/rounds$/, methods: ['GET', 'POST'] },
  { pattern: /^placement\/drives\/\d+\/(eligible-data|applicants-data|applicants-export)$/, methods: ['GET'] },
  { pattern: /^placement\/drives\/\d+\/applicants\/(status|override)$/, methods: ['POST'] },
  { pattern: /^placement\/drives\/\d+\/roles$/, methods: ['POST'] },
  { pattern: /^placement\/drives\/\d+\/roles\/\d+$/, methods: ['DELETE'] },
  { pattern: /^placement\/drives\/\d+\/eligibility$/, methods: ['POST'] },
  { pattern: /^placement\/drives\/\d+\/eligibility\/\d+$/, methods: ['DELETE'] },

  { pattern: /^placement\/rounds\/\d+$/, methods: ['GET', 'DELETE'] },
  { pattern: /^placement\/rounds\/\d+\/(seed|save|publish|notify|slots|slots\/auto)$/, methods: ['POST'] },
  { pattern: /^placement\/rounds\/\d+\/slots\/\d+$/, methods: ['DELETE'] },

  { pattern: /^placement\/verification$/, methods: ['GET'] },
  { pattern: /^placement\/verification\/data$/, methods: ['GET'] },
  { pattern: /^placement\/verification\/\d+$/, methods: ['GET', 'POST'] },

  { pattern: /^placement\/offers$/, methods: ['GET', 'POST'] },
  { pattern: /^placement\/offers\/data$/, methods: ['GET'] },
  { pattern: /^placement\/offers\/create$/, methods: ['GET'] },
  { pattern: /^placement\/offers\/\d+$/, methods: ['GET'] },
  { pattern: /^placement\/offers\/\d+\/(status|verify)$/, methods: ['POST'] },

  { pattern: /^placement\/training$/, methods: ['GET', 'POST'] },
  { pattern: /^placement\/training\/data$/, methods: ['GET'] },
  { pattern: /^placement\/training\/create$/, methods: ['GET'] },
  { pattern: /^placement\/training\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^placement\/training\/\d+\/edit$/, methods: ['GET'] },
  { pattern: /^placement\/training\/\d+\/(assign|save)$/, methods: ['POST'] },

  { pattern: /^placement\/resume-reviews$/, methods: ['GET'] },
  { pattern: /^placement\/resume-reviews\/data$/, methods: ['GET'] },
  { pattern: /^placement\/resume-reviews\/\d+$/, methods: ['GET', 'POST'] },

  { pattern: /^placement\/requirements$/, methods: ['GET'] },
  { pattern: /^placement\/requirements\/data$/, methods: ['GET'] },
  { pattern: /^placement\/requirements\/\d+$/, methods: ['POST'] },

  { pattern: /^placement\/notifications$/, methods: ['GET'] },
  { pattern: /^placement\/notifications\/data$/, methods: ['GET'] },
  { pattern: /^placement\/notifications\/send$/, methods: ['POST'] },
  { pattern: /^placement\/notifications\/\d+\/resend$/, methods: ['POST'] },

  { pattern: /^placement\/settings$/, methods: ['GET', 'POST'] },
  { pattern: /^placement\/settings\/audit-data$/, methods: ['GET'] },

  { pattern: /^placement\/dashboard$/, methods: ['GET'] },

  { pattern: /^placement\/reports$/, methods: ['GET'] },
  { pattern: /^placement\/reports\/[a-z_]+$/, methods: ['GET'] },
  { pattern: /^placement\/reports\/[a-z_]+\/data$/, methods: ['GET'] },
  { pattern: /^placement\/reports\/[a-z_]+\/export\/(excel|pdf)$/, methods: ['GET'] },
];
