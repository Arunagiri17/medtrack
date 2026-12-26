output "certificate_dns_record" {
  description = "Add this CNAME in Hostinger to prove you own the domain."
  value = [for o in aws_acm_certificate.api.domain_validation_options : {
    name  = o.resource_record_name
    value = o.resource_record_value
  }]
}

output "api_cname_target" {
  description = "Point api.<site_domain> here in Hostinger."
  value       = aws_cloudfront_distribution.api.domain_name
}

output "deploy_role_arns" {
  value = { for env, role in aws_iam_role.deploy : env => role.arn }
}

output "staging_url" {
  value = aws_lambda_function_url.live["staging"].function_url
}

output "staging_origin_secret" {
  value     = random_password.origin["staging"].result
  sensitive = true
}
