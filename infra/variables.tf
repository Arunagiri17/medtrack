variable "region" {
  type    = string
  default = "ap-south-1"
}

variable "site_domain" {
  description = "Address of the web app. The API is served from api.<site_domain>."
  type        = string
  default     = "medtrack.arunagiri.dev"
}

variable "github_subject_prefix" {
  description = "Start of the OIDC subject GitHub sends for this repository. See docs/DEPLOYMENT.md."
  type        = string
}

variable "alert_email" {
  description = "Receives an email when AWS spending passes the budget."
  type        = string
  sensitive   = true # Workflow logs are public.
}

variable "max_concurrency" {
  description = "Cap on parallel Lambda runs per environment. -1 means no cap. New AWS accounts often have too small a quota to reserve any."
  type        = number
  default     = -1
}
