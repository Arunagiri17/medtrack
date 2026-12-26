# Run once by hand. It lets GitHub Actions sign in to AWS and manage everything in infra/.
# Steps are in docs/DEPLOYMENT.md.
terraform {
  required_version = ">= 1.11"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.28" }
  }
  backend "s3" {
    key          = "medtrack/bootstrap.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = "ap-south-1"
  default_tags { tags = { Project = "medtrack" } }
}

variable "github_subject_prefix" {
  description = "Start of the OIDC subject GitHub sends for this repository. See docs/DEPLOYMENT.md."
  type        = string
}

variable "state_bucket" {
  description = "Bucket that holds the Terraform state."
  type        = string
}

data "aws_caller_identity" "current" {}

locals {
  account = data.aws_caller_identity.current.account_id
  bucket  = "arn:aws:s3:::${var.state_bucket}"
  state   = "${local.bucket}/medtrack/terraform.tfstate"
  plans   = "${local.bucket}/medtrack/plans/*"

  # Which GitHub jobs may use each role
  roles = {
    infra-plan-pr   = "pull_request"
    infra-plan-main = "ref:refs/heads/main"
    infra-apply     = "environment:infra" # Only after approval
  }
}

# GitHub Actions signs in with short-lived tokens, so no AWS keys are stored in GitHub.
resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

resource "aws_iam_role" "infra" {
  for_each = local.roles
  name     = "medtrack-${each.key}"
  # The first apply waits for a DNS record, so it can take more than the usual hour.
  max_session_duration = each.key == "infra-apply" ? 7200 : 3600
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRoleWithWebIdentity"
      Principal = { Federated = aws_iam_openid_connect_provider.github.arn }
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          "token.actions.githubusercontent.com:sub" = "${var.github_subject_prefix}:${each.value}"
        }
      }
    }]
  })
}

# Planning compares the code with AWS. It can't change AWS or read the database passwords.
resource "aws_iam_role_policy" "plan" {
  for_each = toset(["infra-plan-pr", "infra-plan-main"])
  name     = "plan"
  role     = aws_iam_role.infra[each.key].id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = concat(
      [
        { Effect = "Allow", Action = "s3:ListBucket", Resource = local.bucket },
        { Effect = "Allow", Action = "s3:GetObject", Resource = local.state },
        {
          Effect = "Allow"
          Action = [
            "acm:DescribeCertificate",
            "acm:ListTagsForCertificate",
            "budgets:ListTagsForResource",
            "budgets:ViewBudget",
            "cloudfront:Get*",
            "cloudfront:List*",
            "iam:GetRole",
            "iam:GetRolePolicy",
            "iam:ListAttachedRolePolicies",
            "iam:ListRolePolicies",
            "lambda:Get*",
            "lambda:List*",
            "logs:DescribeLogGroups",
            "logs:ListTagsForResource",
            "scheduler:GetSchedule",
          ]
          Resource = "*"
        },
      ],
      # Only main saves its plan, so a pull request can't swap the one waiting for approval.
      each.key == "infra-plan-main" ? [{ Effect = "Allow", Action = "s3:PutObject", Resource = local.plans }] : [],
    )
  })
}

# Applying is limited to MedTrack's own resources where AWS allows it.
resource "aws_iam_role_policy" "apply" {
  name = "apply"
  role = aws_iam_role.infra["infra-apply"].id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = "s3:ListBucket", Resource = local.bucket },
      { Effect = "Allow", Action = ["s3:GetObject", "s3:PutObject"], Resource = local.state },
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
        Resource = "${local.state}.tflock"
      },
      { Effect = "Allow", Action = ["s3:GetObject", "s3:DeleteObject"], Resource = local.plans },
      {
        Effect = "Allow"
        Action = ["budgets:*", "iam:*", "lambda:*", "logs:*", "scheduler:*"]
        Resource = [
          "arn:aws:budgets::${local.account}:budget/medtrack-*",
          "arn:aws:iam::${local.account}:role/medtrack-*",
          "arn:aws:lambda:*:${local.account}:function:medtrack-*",
          "arn:aws:logs:*:${local.account}:log-group:/aws/lambda/medtrack-*",
          "arn:aws:scheduler:*:${local.account}:schedule/default/medtrack-*",
        ]
      },
      # These don't support limits by name.
      { Effect = "Allow", Action = ["acm:*", "cloudfront:*", "logs:DescribeLogGroups"], Resource = "*" },
      # It can't widen its own access.
      { Effect = "Deny", Action = "iam:*", Resource = "arn:aws:iam::${local.account}:role/medtrack-infra-*" },
    ]
  })
}

output "aws_account_id" {
  description = "Save this as the AWS_ACCOUNT_ID repository variable in GitHub."
  value       = local.account
}
