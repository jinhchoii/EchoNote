#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import 'source-map-support/register';
import { EchoNoteStack } from './echonote-stack';

const app = new cdk.App();

new EchoNoteStack(app, 'EchoNoteStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'ca-central-1', // As specified in the architecture
  },
  description: 'EchoNote - AI-powered meeting notes system',
});

app.synth();




